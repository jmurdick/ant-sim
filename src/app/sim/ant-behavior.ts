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

/** Ant.wallHitDistance while the ant is not following a wall. */
export const NOT_FOLLOWING_WALL = 0;

/** How far ahead an ant checks for a wall in the direction it wants to go. */
const WALL_PROBE_DISTANCE = 12;

/** Walking straight to a visible target turns this many times faster than scent-following. */
const TARGET_TURN_MULTIPLIER = 2;

/**
 * Advances one ant by one step: steer, move, remember the path, interact, lay pheromone, then age
 * the trail (see `ageTrail`).
 */
export function stepAnt(ant: Ant, world: AntSurroundings, config: SimConfig): void {
  const followingWall = steer(ant, world, config);
  const startX = ant.x;
  const startY = ant.y;
  move(ant, world, config.antSpeed);
  rememberPath(ant, ant.x - startX, ant.y - startY, world, config.navigationError);
  interact(ant, world);
  layPheromone(ant, world, config);
  ageTrail(ant, followingWall, config.trailMemory);
}

/**
 * Ages the trail by one step, except for steps spent walking along a wall, up to `trailMemory` of
 * them per trip. The way round a long wall can take longer than `trailMemory`, and the trail
 * would fade before it got round. The budget stops an ant that circles a wall forever (its sense
 * of home has drifted inside a wall block) from laying fresh trail forever.
 */
function ageTrail(ant: Ant, followingWall: boolean, trailMemory: number): void {
  if (followingWall && ant.detourSteps < trailMemory) ant.detourSteps++;
  else ant.stepsSinceTarget++;
}

/** Turns the ant for this step. Returns whether it is walking along a wall on its way home. */
function steer(ant: Ant, world: AntSurroundings, config: SimConfig): boolean {
  let followingWall = false;
  const target = visibleTarget(ant, world);
  if (target) {
    const bearing = Math.atan2(target.y - ant.y, target.x - ant.x);
    turnToward(ant, bearing, config.turnRate * TARGET_TURN_MULTIPLIER);
  } else if (ant.carryingFood) {
    // A wall being followed comes first, then scent, then the home vector.
    const followedScent = !isFollowingWall(ant) && followHomeScent(ant, world, config);
    if (!followedScent) followingWall = steerByHomeVector(ant, world, config);
  } else {
    followScent(ant, world.foodTrail, world.obstacles, config);
  }
  ant.angle += (world.random() * 2 - 1) * config.wanderStrength;
  return followingWall;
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
 * Follows home scent only while the ant is heading within 90° of where it believes home is (in
 * any direction once it is near that spot, where the home vector is no guide). Home scent is laid
 * by ants wandering every way, so followed blindly it can lead a loaded ant away from home. A
 * tighter limit (60°) breaks the two-bridge result; a looser one (120°) helps less round walls.
 * Returns false when the ant should steer by its home vector instead.
 */
function followHomeScent(ant: Ant, world: AntSurroundings, config: SimConfig): boolean {
  return isHeadingHomeward(ant) && followScent(ant, world.homeTrail, world.obstacles, config);
}

/** Within 90° of the believed home bearing, or anywhere once near the believed nest. */
function isHeadingHomeward(ant: Ant): boolean {
  return isNearBelievedNest(ant) || Math.cos(homeBearing(ant) - ant.angle) > 0;
}

/**
 * Heads back along the remembered path; near the believed nest spot, keeps wandering to search.
 * When a wall blocks the way home, it follows the wall (see `headingAlongWall`) and returns true.
 */
function steerByHomeVector(
  ant: Ant,
  { obstacles: walls, random }: Pick<AntSurroundings, 'obstacles' | 'random'>,
  config: SimConfig,
): boolean {
  if (isNearBelievedNest(ant)) {
    stopFollowingWall(ant);
    return false;
  }
  const home = homeBearing(ant);
  const homeDistance = Math.hypot(ant.nestOffsetX, ant.nestOffsetY);
  const wayHomeClear = isClearToward(ant, walls, home);
  if (isFollowingWall(ant)) {
    if (!canLeaveWall(ant, wayHomeClear, homeDistance)) {
      turnToward(ant, headingAlongWall(ant, walls, pickWallSide(ant, random)), config.turnRate);
      return true;
    }
    // The side is kept for the rest of the trip, so the next wall is walked round the same way.
    stopFollowingWall(ant);
  }
  if (wayHomeClear) {
    turnToward(ant, home, config.turnRate);
    return false;
  }
  // homeDistance > HOME_SEARCH_RADIUS > 0 here, so it can't be mistaken for NOT_FOLLOWING_WALL.
  ant.wallHitDistance = homeDistance;
  turnToward(ant, headingAlongWall(ant, walls, pickWallSide(ant, random)), config.turnRate);
  return true;
}

/**
 * Leave the wall only once the way home is clear AND the ant is closer to home than where it hit
 * the wall. In a V or any pocket the way home looks clear at the mouth, and leaving there leads
 * straight back in. An ant whose sense of home has drifted inside a wall block never meets this
 * and circles the block: it is lost either way, and `ageTrail` stops it laying fresh trail.
 */
function canLeaveWall(ant: Ant, wayHomeClear: boolean, homeDistance: number): boolean {
  return wayHomeClear && homeDistance < ant.wallHitDistance;
}

/** Whether the ant is walking along a wall on its way home (it hit one and hasn't left it). */
function isFollowingWall(ant: Ant): boolean {
  return ant.wallHitDistance !== NOT_FOLLOWING_WALL;
}

function stopFollowingWall(ant: Ant): void {
  ant.wallHitDistance = NOT_FOLLOWING_WALL;
}

/** The ant's wall side for this trip, picked at random the first time it meets a wall. */
function pickWallSide(ant: Ant, random: RandomSource): 1 | -1 {
  if (ant.wallSide !== 0) return ant.wallSide;
  const side = random() < 0.5 ? 1 : -1;
  ant.wallSide = side;
  return side;
}

/**
 * Wall following with a hand on the wall, the way real ants and the robot "Bug" algorithms get
 * round obstacles. The wall is kept on one side: on the right of the heading for `side` 1, on
 * the left for -1 (headings grow clockwise on screen). A wall ahead means a corner, so turn away
 * from it; a wall that has fallen away on the wall side means an end or an outside corner, so
 * turn back toward it; otherwise carry on along it. Returns the heading to steer for.
 */
function headingAlongWall(ant: Ant, walls: ObstacleGrid, side: 1 | -1): number {
  const quarterTurn = (side * Math.PI) / 2;
  if (!isClearToward(ant, walls, ant.angle)) return ant.angle + quarterTurn;
  const towardWall = ant.angle - quarterTurn;
  return isClearToward(ant, walls, towardWall) ? towardWall : ant.angle;
}
/** Whether the ant is within HOME_SEARCH_RADIUS of where it believes the nest is. */
function isNearBelievedNest(ant: Ant): boolean {
  return ant.nestOffsetX ** 2 + ant.nestOffsetY ** 2 <= HOME_SEARCH_RADIUS ** 2;
}

/** The direction the ant believes the nest lies in (path integration). */
function homeBearing(ant: Ant): number {
  return Math.atan2(-ant.nestOffsetY, -ant.nestOffsetX);
}

/** Whether no wall lies within WALL_PROBE_DISTANCE of the ant in the direction `heading`. */
function isClearToward(ant: Ant, walls: ObstacleGrid, heading: number): boolean {
  const probe = {
    x: ant.x + Math.cos(heading) * WALL_PROBE_DISTANCE,
    y: ant.y + Math.sin(heading) * WALL_PROBE_DISTANCE,
  };
  return walls.hasLineOfSight(ant, probe);
}

/** Scent at a sensor tip; a sensor inside a wall smells nothing. */
function senseAt(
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
 * Turns back the way it came, restarts trail freshness and forgets its wall side and detour
 * budget, as it has just touched a target and starts a new trip.
 */
function reverseAtTarget(ant: Ant): void {
  ant.angle += Math.PI;
  ant.wallSide = 0;
  stopFollowingWall(ant);
  ant.detourSteps = 0;
  ant.stepsSinceTarget = 0;
}

/** Deposit fades linearly with the trail's age, so trails form a gradient toward the target. */
function layPheromone(ant: Ant, world: AntSurroundings, config: SimConfig): void {
  const { depositRate, trailMemory } = config;
  const freshness = Math.max(0, 1 - ant.stepsSinceTarget / Math.max(1, trailMemory));
  const trail = ant.carryingFood ? world.foodTrail : world.homeTrail;
  trail.deposit(ant.x, ant.y, depositRate * freshness);
}

function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
