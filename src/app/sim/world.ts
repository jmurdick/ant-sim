import { Ant } from './ant';
import { AntSurroundings, stepAnt } from './ant-behavior';
import { FoodSource } from './food-source';
import { Nest } from './nest';
import { ObstacleGrid } from './obstacle-grid';
import { PheromoneGrid } from './pheromone-grid';
import { Point } from './point';
import { RandomSource } from './random';
import { SimConfig } from './sim-config';
import { WorldLayout } from './world-layout';

export const WORLD_WIDTH = 960;
export const WORLD_HEIGHT = 640;
export const PHEROMONE_CELL_SIZE = 4;
export const NEST_RADIUS = 18;
export const FOOD_RADIUS = 16;
const EDGE_MARGIN = 40;
/**
 * Upper bound on food piles, so clicking cannot grow per-step work without limit. Deliberately
 * above the random-world slider's max (10) so hand-built layouts have room.
 */
export const MAX_FOOD_SOURCES = 20;
/** Extra reach around a pile's radius when erasing, so small piles are easy to hit. */
const ERASE_SLOP = 8;
/**
 * Radius of the wall brush, in world units. A brushed wall is about 2 × 8 = 16 units thick, more
 * than an ant's longest step (max speed 4), so ants can't step over one.
 */
export const WALL_BRUSH_RADIUS = 8;
const PLACEMENT_ATTEMPTS = 200;

export interface WorldStats {
  readonly tick: number;
  readonly foodStored: number;
  readonly foodRemaining: number;
  readonly antsCarrying: number;
  readonly antCount: number;
}

/**
 * The whole simulation state. Structural config (ant count, food) is read once, at construction.
 * With a layout, the nest and piles go where it says (piles refilled to foodPerSource);
 * without one, they are placed at random.
 */
export class World implements AntSurroundings {
  readonly width = WORLD_WIDTH;
  readonly height = WORLD_HEIGHT;
  readonly nest: Nest;
  readonly ants: Ant[];
  readonly foodSources: FoodSource[] = [];
  readonly foodTrail = new PheromoneGrid(WORLD_WIDTH, WORLD_HEIGHT, PHEROMONE_CELL_SIZE);
  readonly homeTrail = new PheromoneGrid(WORLD_WIDTH, WORLD_HEIGHT, PHEROMONE_CELL_SIZE);
  readonly obstacles = new ObstacleGrid(WORLD_WIDTH, WORLD_HEIGHT, PHEROMONE_CELL_SIZE);
  private tick = 0;
  /** Ants leave in spawn order: ants[0 .. released) are out, the rest still wait inside. */
  private released = 0;
  /** Fractional release carried between steps, so a rate of 0.5 lets one ant out every 2 steps. */
  private releaseCredit = 0;

  constructor(
    config: SimConfig,
    readonly random: RandomSource = Math.random,
    layout?: WorldLayout,
  ) {
    this.nest = { x: this.width / 2, y: this.height / 2, radius: NEST_RADIUS, foodStored: 0 };
    if (layout) {
      this.moveNest(layout.nest.x, layout.nest.y);
      this.obstacles.block(layout.walls);
    }
    this.ants = this.spawnAnts(toCount(config.antCount));
    const amount = toCount(config.foodPerSource);
    if (layout) {
      // Re-validate every pile through addFood: layouts may come from saved presets later.
      for (const at of layout.food) this.addFood(at.x, at.y, amount);
    } else {
      this.foodSources.push(...this.placeFood(toCount(config.foodSourceCount), amount));
    }
  }

  /**
   * Adds a pile centred at (x, y). Returns false if it is outside, overlaps the nest or a wall, or
   * the pile cap is reached.
   */
  addFood(x: number, y: number, amount: number): boolean {
    if (!this.contains(x, y) || this.foodSources.length >= MAX_FOOD_SOURCES) return false;
    if (this.obstacles.anyBlockedWithin({ x, y }, FOOD_RADIUS)) return false;
    if (Math.hypot(x - this.nest.x, y - this.nest.y) < NEST_RADIUS + FOOD_RADIUS) return false;
    this.foodSources.push(createFood(x, y, toCount(amount)));
    return true;
  }

  /** Removes the pile under (x, y), if any. Returns whether one was removed. */
  removeFoodAt(x: number, y: number): boolean {
    const index = this.foodSources.findIndex(
      (food) => Math.hypot(x - food.x, y - food.y) <= food.radius + ERASE_SLOP,
    );
    if (index < 0) return false;
    this.foodSources.splice(index, 1);
    return true;
  }

  /**
   * Moves the nest to (x, y), kept inside the world margin. Returns false if (x, y) is outside
   * or the nest would overlap a food pile or a wall.
   */
  moveNest(x: number, y: number): boolean {
    if (!this.contains(x, y)) return false;
    const nx = clamp(x, NEST_RADIUS, this.width - NEST_RADIUS);
    const ny = clamp(y, NEST_RADIUS, this.height - NEST_RADIUS);
    const overlapsFood = this.foodSources.some(
      (food) => Math.hypot(nx - food.x, ny - food.y) < NEST_RADIUS + food.radius,
    );
    if (overlapsFood || this.obstacles.anyBlockedWithin({ x: nx, y: ny }, NEST_RADIUS))
      return false;
    this.nest.x = nx;
    this.nest.y = ny;
    return true;
  }

  /** The current nest and pile positions, for rebuilding this world on Reset. */
  layout(): WorldLayout {
    return {
      nest: { x: this.nest.x, y: this.nest.y },
      food: this.foodSources.map((food) => ({ x: food.x, y: food.y })),
      walls: this.obstacles.blockedCells(),
    };
  }

  /**
   * Paints wall along the line from `from` to `to` with the wall brush (a dot when they are
   * equal). Cells under the nest or a pile are skipped. Returns whether any cell changed.
   */
  paintWall(from: Point, to: Point): boolean {
    const clear = (centre: Point) => !this.isUnderNestOrFood(centre);
    return this.obstacles.paint(from, to, WALL_BRUSH_RADIUS, clear) > 0;
  }

  /** Rubs out wall along the line from `from` to `to` with the wall brush. */
  eraseWall(from: Point, to: Point): boolean {
    return this.obstacles.erase(from, to, WALL_BRUSH_RADIUS) > 0;
  }

  private isUnderNestOrFood(p: Point): boolean {
    if (Math.hypot(p.x - this.nest.x, p.y - this.nest.y) <= this.nest.radius) return true;
    return this.foodSources.some((food) => Math.hypot(p.x - food.x, p.y - food.y) <= food.radius);
  }

  private contains(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x <= this.width && y <= this.height;
  }

  /** Advances the simulation by one step using the given live config. */
  step(config: SimConfig): void {
    this.releaseAnts(config.releaseRate);
    for (const ant of this.ants) {
      if (ant.inNest) continue;
      stepAnt(ant, this, config);
    }
    const walls = this.obstacles.blocked;
    this.foodTrail.evaporateAndDiffuse(config.evaporation, config.diffusion, walls);
    this.homeTrail.evaporateAndDiffuse(config.evaporation, config.diffusion, walls);
    this.tick++;
  }

  /** True once every unit of food has been delivered to the nest. */
  isFinished(): boolean {
    return (
      this.foodSources.every((food) => food.amount === 0) &&
      this.ants.every((ant) => !ant.carryingFood)
    );
  }

  stats(): WorldStats {
    let foodRemaining = 0;
    for (const food of this.foodSources) foodRemaining += food.amount;
    let antsCarrying = 0;
    for (const ant of this.ants) if (ant.carryingFood) antsCarrying++;
    return {
      tick: this.tick,
      foodStored: this.nest.foodStored,
      foodRemaining,
      antsCarrying,
      antCount: this.ants.length,
    };
  }

  /**
   * Lets `rate` ants per step out of the nest (fractions carry over) until none are left. Each
   * leaves from where the nest is now, which may have moved since the ants were spawned.
   */
  private releaseAnts(rate: number): void {
    const waiting = this.ants.length - this.released;
    // Written as !(rate > 0) so NaN is rejected too; it would poison the credit for good.
    if (waiting <= 0 || !(rate > 0)) return;
    this.releaseCredit += rate;
    const count = Math.min(Math.floor(this.releaseCredit), waiting);
    this.releaseCredit -= count;
    for (let i = 0; i < count; i++) {
      const ant = this.ants[this.released + i];
      if (!ant.inNest) continue; // already out (e.g. placed by hand); leave it where it is
      ant.inNest = false;
      ant.x = this.nest.x;
      ant.y = this.nest.y;
    }
    this.released += count;
  }

  private spawnAnts(count: number): Ant[] {
    return Array.from({ length: count }, () => ({
      x: this.nest.x,
      y: this.nest.y,
      angle: this.random() * Math.PI * 2,
      carryingFood: false,
      inNest: true,
      stepsSinceTarget: 0,
      nestOffsetX: 0,
      nestOffsetY: 0,
      wallSide: 0,
      wallHitDistance: 0,
      detourSteps: 0,
    }));
  }

  /**
   * Scatters food away from the nest and from each other. Placement is bounded: after
   * PLACEMENT_ATTEMPTS the last candidate is used even if it is crowded.
   */
  private placeFood(count: number, amount: number): FoodSource[] {
    const minFromNest = Math.min(this.width, this.height) * 0.3;
    const minBetween = FOOD_RADIUS * 4;
    const sources: FoodSource[] = [];
    for (let i = 0; i < count; i++) {
      let candidate = this.randomFoodPosition();
      for (let attempt = 0; attempt < PLACEMENT_ATTEMPTS; attempt++) {
        const farFromNest =
          Math.hypot(candidate.x - this.nest.x, candidate.y - this.nest.y) >= minFromNest;
        const farFromOthers = sources.every(
          (s) => Math.hypot(candidate.x - s.x, candidate.y - s.y) >= minBetween,
        );
        if (farFromNest && farFromOthers) break;
        candidate = this.randomFoodPosition();
      }
      sources.push(createFood(candidate.x, candidate.y, amount));
    }
    return sources;
  }

  private randomFoodPosition(): { x: number; y: number } {
    return {
      x: EDGE_MARGIN + this.random() * (this.width - EDGE_MARGIN * 2),
      y: EDGE_MARGIN + this.random() * (this.height - EDGE_MARGIN * 2),
    };
  }
}

function toCount(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

function createFood(x: number, y: number, amount: number): FoodSource {
  return { x, y, radius: FOOD_RADIUS, initialAmount: amount, amount };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
