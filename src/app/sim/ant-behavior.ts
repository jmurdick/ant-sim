import { Ant } from './ant';
import { FoodSource } from './food-source';
import { Nest } from './nest';
import { PheromoneGrid } from './pheromone-grid';
import { RandomSource } from './random';
import { SimConfig } from './sim-config';

/** Within this distance an ant sees its target (nest or food) and walks straight to it. */
export const PERCEPTION_RADIUS = 28;
/** Scent weaker than this is not detected; without it, near-zero traces steer ants as hard as fresh trails. */
export const SCENT_THRESHOLD = 0.05;

/** Everything an ant can perceive or change during one step. */
export interface AntSurroundings {
  readonly nest: Nest;
  readonly foodSources: readonly FoodSource[];
  /** Laid by ants carrying food; followed by searching ants. */
  readonly foodTrail: PheromoneGrid;
  /** Laid by searching ants; followed by ants carrying food home. */
  readonly homeTrail: PheromoneGrid;
  readonly width: number;
  readonly height: number;
  readonly random: RandomSource;
}

/** Within this distance of where it believes the nest is, a lost ant searches locally instead. */
export const HOME_SEARCH_RADIUS = 12;

/** Walking straight to a visible target turns this many times faster than scent-following. */
const TARGET_TURN_MULTIPLIER = 2;

/** Advances one ant by one step: steer, move, remember the path, interact, then lay pheromone. */
export function stepAnt(ant: Ant, world: AntSurroundings, config: SimConfig): void {
  steer(ant, world, config);
  const startX = ant.x;
  const startY = ant.y;
  move(ant, world, config.antSpeed);
  rememberPath(ant, ant.x - startX, ant.y - startY, world, config.navigationError);
  interact(ant, world);
  layPheromone(ant, world, config);
}

function steer(ant: Ant, world: AntSurroundings, config: SimConfig): void {
  const target = visibleTarget(ant, world);
  if (target) {
    const bearing = Math.atan2(target.y - ant.y, target.x - ant.x);
    turnToward(ant, bearing, config.turnRate * TARGET_TURN_MULTIPLIER);
  } else if (ant.carryingFood) {
    // Scent first, so trails stay the main signal; the home vector is the fallback.
    if (!followScent(ant, world.homeTrail, config)) steerByHomeVector(ant, config);
  } else {
    followScent(ant, world.foodTrail, config);
  }
  ant.angle += (world.random() * 2 - 1) * config.wanderStrength;
}

/** The nest when carrying food, otherwise the nearest non-empty food source, if close enough. */
function visibleTarget(ant: Ant, world: AntSurroundings): { x: number; y: number } | null {
  if (ant.carryingFood) {
    return distance(ant, world.nest) <= world.nest.radius + PERCEPTION_RADIUS ? world.nest : null;
  }
  let nearest: FoodSource | null = null;
  let nearestDistance = Infinity;
  for (const food of world.foodSources) {
    const d = distance(ant, food);
    if (food.amount > 0 && d <= food.radius + PERCEPTION_RADIUS && d < nearestDistance) {
      nearest = food;
      nearestDistance = d;
    }
  }
  return nearest;
}

/**
 * Classic three-sensor rule: keep straight if the centre is strongest, else turn to the stronger
 * side. Returns false when no scent is detected.
 */
function followScent(ant: Ant, trail: PheromoneGrid, config: SimConfig): boolean {
  const sensorAngle = (config.sensorAngleDeg * Math.PI) / 180;
  const left = senseAt(ant, trail, -sensorAngle, config.sensorDistance);
  const centre = senseAt(ant, trail, 0, config.sensorDistance);
  const right = senseAt(ant, trail, sensorAngle, config.sensorDistance);
  if (Math.max(left, centre, right) < SCENT_THRESHOLD) return false;
  if (centre < left || centre < right) {
    ant.angle += left > right ? -config.turnRate : config.turnRate;
  }
  return true;
}

/** Heads back along the remembered path; near the believed nest spot, keeps wandering to search. */
function steerByHomeVector(ant: Ant, config: SimConfig): void {
  const offsetSquared = ant.nestOffsetX ** 2 + ant.nestOffsetY ** 2;
  if (offsetSquared <= HOME_SEARCH_RADIUS ** 2) return;
  turnToward(ant, Math.atan2(-ant.nestOffsetY, -ant.nestOffsetX), config.turnRate);
}

function senseAt(ant: Ant, trail: PheromoneGrid, offset: number, reach: number): number {
  const heading = ant.angle + offset;
  return trail.sample(ant.x + Math.cos(heading) * reach, ant.y + Math.sin(heading) * reach);
}

function turnToward(ant: Ant, desired: number, maxTurn: number): void {
  const diff = Math.atan2(Math.sin(desired - ant.angle), Math.cos(desired - ant.angle));
  ant.angle += Math.max(-maxTurn, Math.min(maxTurn, diff));
}

/** Moves forward and bounces off the world edges. */
function move(ant: Ant, world: AntSurroundings, speed: number): void {
  ant.x += Math.cos(ant.angle) * speed;
  ant.y += Math.sin(ant.angle) * speed;
  if (ant.x < 0 || ant.x > world.width) {
    ant.angle = Math.PI - ant.angle;
    ant.x = Math.max(0, Math.min(world.width, ant.x));
  }
  if (ant.y < 0 || ant.y > world.height) {
    ant.angle = -ant.angle;
    ant.y = Math.max(0, Math.min(world.height, ant.y));
  }
}

/**
 * Path integration: adds the step actually taken (dx, dy) to the nest offset, rotated by a random
 * sensing error of up to ±maxError radians. At the nest the offset is exact again, so it resets.
 */
function rememberPath(
  ant: Ant,
  dx: number,
  dy: number,
  { nest, random }: Pick<AntSurroundings, 'nest' | 'random'>,
  maxError: number,
): void {
  if (distance(ant, nest) <= nest.radius) {
    ant.nestOffsetX = 0;
    ant.nestOffsetY = 0;
    return;
  }
  if (maxError <= 0) {
    ant.nestOffsetX += dx;
    ant.nestOffsetY += dy;
    return;
  }
  const error = (random() * 2 - 1) * maxError;
  const cos = Math.cos(error);
  const sin = Math.sin(error);
  ant.nestOffsetX += dx * cos - dy * sin;
  ant.nestOffsetY += dx * sin + dy * cos;
}

/** Picks up food, drops it at the nest, and refreshes trail strength at either target. */
function interact(ant: Ant, world: AntSurroundings): void {
  const atNest = distance(ant, world.nest) <= world.nest.radius;
  if (ant.carryingFood) {
    if (!atNest) return;
    world.nest.foodStored++;
    ant.carryingFood = false;
    reverseAtTarget(ant);
    return;
  }
  if (atNest) ant.stepsSinceTarget = 0;
  for (const food of world.foodSources) {
    if (food.amount > 0 && distance(ant, food) <= food.radius) {
      food.amount--;
      ant.carryingFood = true;
      reverseAtTarget(ant);
      return;
    }
  }
}

/** Turns back the way it came and restarts trail freshness, as it has just touched a target. */
function reverseAtTarget(ant: Ant): void {
  ant.angle += Math.PI;
  ant.stepsSinceTarget = 0;
}

/** Deposit fades linearly with time since the last target, so trails form a gradient toward it. */
function layPheromone(ant: Ant, world: AntSurroundings, config: SimConfig): void {
  const { depositRate, trailMemory } = config;
  const freshness = Math.max(0, 1 - ant.stepsSinceTarget / Math.max(1, trailMemory));
  const trail = ant.carryingFood ? world.foodTrail : world.homeTrail;
  trail.deposit(ant.x, ant.y, depositRate * freshness);
  ant.stepsSinceTarget++;
}

function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
