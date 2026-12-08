import { Ant } from './ant';
import { FoodSource } from './food-source';
import { Nest } from './nest';
import { ObstacleGrid } from './obstacle-grid';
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
  /** Walls: ants can't enter them, can't sense through them and can't see past them. */
  readonly obstacles: ObstacleGrid;
  readonly width: number;
  readonly height: number;
  readonly random: RandomSource;
}

/** Within this distance of where it believes the nest is, a lost ant searches locally instead. */
export const HOME_SEARCH_RADIUS = 12;

/** How far ahead an ant checks for a wall in the direction it wants to go. */
const WALL_PROBE_DISTANCE = 12;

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
    if (!followScent(ant, world.homeTrail, world.obstacles, config))
      steerByHomeVector(ant, world, config);
  } else {
    followScent(ant, world.foodTrail, world.obstacles, config);
  }
  ant.angle += (world.random() * 2 - 1) * config.wanderStrength;
}

/** The nest when carrying food, otherwise the nearest non-empty food source, if close enough. */
function visibleTarget(ant: Ant, world: AntSurroundings): { x: number; y: number } | null {
  if (ant.carryingFood) {
    const nestVisible =
      distance(ant, world.nest) <= world.nest.radius + PERCEPTION_RADIUS &&
      world.obstacles.hasLineOfSight(ant, world.nest);
    return nestVisible ? world.nest : null;
  }
  let nearest: FoodSource | null = null;
  let nearestDistance = Infinity;
  for (const food of world.foodSources) {
    const d = distance(ant, food);
    const closerAndInReach =
      food.amount > 0 && d <= food.radius + PERCEPTION_RADIUS && d < nearestDistance;
    if (closerAndInReach && world.obstacles.hasLineOfSight(ant, food)) {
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
function followScent(
  ant: Ant,
  trail: PheromoneGrid,
  walls: ObstacleGrid,
  config: SimConfig,
): boolean {
  const sensorAngle = (config.sensorAngleDeg * Math.PI) / 180;
  const left = senseAt(ant, trail, walls, -sensorAngle, config.sensorDistance);
  const centre = senseAt(ant, trail, walls, 0, config.sensorDistance);
  const right = senseAt(ant, trail, walls, sensorAngle, config.sensorDistance);
  if (Math.max(left, centre, right) < SCENT_THRESHOLD) return false;
  if (centre < left || centre < right) {
    ant.angle += left > right ? -config.turnRate : config.turnRate;
  }
  return true;
}

/**
 * Heads back along the remembered path; near the believed nest spot, keeps wandering to search.
 * When a wall blocks the way home, it walks along the wall instead (see `alongWall`).
 */
function steerByHomeVector(
  ant: Ant,
  { obstacles: walls, random }: Pick<AntSurroundings, 'obstacles' | 'random'>,
  config: SimConfig,
): void {
  const offsetSquared = ant.nestOffsetX ** 2 + ant.nestOffsetY ** 2;
  if (offsetSquared <= HOME_SEARCH_RADIUS ** 2) return;
  const home = Math.atan2(-ant.nestOffsetY, -ant.nestOffsetX);
  if (isClearToward(ant, walls, home)) {
    turnToward(ant, home, config.turnRate);
    return;
  }
  if (ant.wallSide === 0) ant.wallSide = random() < 0.5 ? 1 : -1;
  turnToward(ant, alongWall(ant, walls, home, ant.wallSide), config.turnRate);
}

/**
 * Wall following, the way real ants get round obstacles: the heading along the face of the wall
 * that blocks `desired`, turned toward `side`. Keeping the same side carries the ant past
 * corners and round the wall's end. At an inside corner (the face is blocked too) it turns the
 * same way again, onto the next face.
 */
function alongWall(ant: Ant, walls: ObstacleGrid, desired: number, side: 1 | -1): number {
  const quarterTurn = (side * Math.PI) / 2;
  const along = facingWall(ant, walls, desired) + quarterTurn;
  return isClearToward(ant, walls, along) ? along : along + quarterTurn;
}

/**
 * Walls are made of axis-aligned cells, so the face in the way is either upright (blocking the
 * horizontal part of `desired`) or flat (blocking the vertical part). Returns the heading straight
 * at that face. At an outside corner, where neither part alone is blocked, returns `desired`, so
 * the ant goes round the corner on a tangent.
 */
function facingWall(ant: Ant, walls: ObstacleGrid, desired: number): number {
  const horizontal = Math.cos(desired) >= 0 ? 0 : Math.PI;
  if (!isClearToward(ant, walls, horizontal)) return horizontal;
  const vertical = Math.sin(desired) >= 0 ? Math.PI / 2 : -Math.PI / 2;
  if (!isClearToward(ant, walls, vertical)) return vertical;
  return desired;
}

/** Whether no wall lies within WALL_PROBE_DISTANCE of the ant in the direction `heading`. */
function isClearToward(ant: Ant, walls: ObstacleGrid, heading: number): boolean {
  const probe = {
    x: ant.x + Math.cos(heading) * WALL_PROBE_DISTANCE,
    y: ant.y + Math.sin(heading) * WALL_PROBE_DISTANCE,
  };
  return walls.hasLineOfSight(ant, probe);
}

/** Scent at a sensor tip; a sensor inside a wall smells nothing. */ function senseAt(
  ant: Ant,
  trail: PheromoneGrid,
  walls: ObstacleGrid,
  offset: number,
  reach: number,
): number {
  const heading = ant.angle + offset;
  const x = ant.x + Math.cos(heading) * reach;
  const y = ant.y + Math.sin(heading) * reach;
  return walls.isBlockedAt(x, y) ? 0 : trail.sample(x, y);
}

function turnToward(ant: Ant, desired: number, maxTurn: number): void {
  const diff = Math.atan2(Math.sin(desired - ant.angle), Math.cos(desired - ant.angle));
  ant.angle += Math.max(-maxTurn, Math.min(maxTurn, diff));
}

/**
 * Moves forward: bounces off the world edges first, then slides along any wall in the way, so
 * the end point is always inside the world and never inside a wall.
 */
function move(ant: Ant, world: AntSurroundings, speed: number): void {
  let nextX = ant.x + Math.cos(ant.angle) * speed;
  let nextY = ant.y + Math.sin(ant.angle) * speed;
  if (nextX < 0 || nextX > world.width) {
    ant.angle = Math.PI - ant.angle;
    nextX = Math.max(0, Math.min(world.width, nextX));
  }
  if (nextY < 0 || nextY > world.height) {
    ant.angle = -ant.angle;
    nextY = Math.max(0, Math.min(world.height, nextY));
  }
  stepAroundWalls(ant, world.obstacles, nextX, nextY);
}

/**
 * Moves to (nextX, nextY) unless that is inside a wall. Walls are made of axis-aligned cells, so
 * a blocked ant keeps whichever half of the step is free and reflects off that face (sliding
 * along the wall); if both halves are blocked it is in a corner and turns back. An ant already
 * inside a wall (one was painted on it) moves freely so it can get out.
 */
function stepAroundWalls(ant: Ant, walls: ObstacleGrid, nextX: number, nextY: number): void {
  if (!walls.isBlockedAt(nextX, nextY) || walls.isBlockedAt(ant.x, ant.y)) {
    ant.x = nextX;
    ant.y = nextY;
  } else if (!walls.isBlockedAt(nextX, ant.y)) {
    ant.x = nextX;
    ant.angle = -ant.angle;
  } else if (!walls.isBlockedAt(ant.x, nextY)) {
    ant.y = nextY;
    ant.angle = Math.PI - ant.angle;
  } else {
    ant.angle += Math.PI;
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

/**
 * Turns back the way it came, restarts trail freshness and forgets its wall side, as it has just
 * touched a target and starts a new trip.
 */
function reverseAtTarget(ant: Ant): void {
  ant.angle += Math.PI;
  ant.wallSide = 0;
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
