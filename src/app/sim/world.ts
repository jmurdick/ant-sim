import { Ant } from './ant';
import { AntSurroundings, stepAnt } from './ant-behavior';
import { FoodSource } from './food-source';
import { Nest } from './nest';
import { PheromoneGrid } from './pheromone-grid';
import { RandomSource } from './random';
import { SimConfig } from './sim-config';

export const WORLD_WIDTH = 960;
export const WORLD_HEIGHT = 640;
export const PHEROMONE_CELL_SIZE = 4;
export const NEST_RADIUS = 18;
export const FOOD_RADIUS = 16;
const EDGE_MARGIN = 40;
const PLACEMENT_ATTEMPTS = 200;

export interface WorldStats {
  readonly tick: number;
  readonly foodStored: number;
  readonly foodRemaining: number;
  readonly antsCarrying: number;
  readonly antCount: number;
}

/** The whole simulation state. Structural config (ant count, food) is read once, at construction. */
export class World implements AntSurroundings {
  readonly width = WORLD_WIDTH;
  readonly height = WORLD_HEIGHT;
  readonly nest: Nest;
  readonly ants: Ant[];
  readonly foodSources: FoodSource[];
  readonly foodTrail = new PheromoneGrid(WORLD_WIDTH, WORLD_HEIGHT, PHEROMONE_CELL_SIZE);
  readonly homeTrail = new PheromoneGrid(WORLD_WIDTH, WORLD_HEIGHT, PHEROMONE_CELL_SIZE);
  private tick = 0;

  constructor(
    config: SimConfig,
    readonly random: RandomSource = Math.random,
  ) {
    this.nest = { x: this.width / 2, y: this.height / 2, radius: NEST_RADIUS, foodStored: 0 };
    this.ants = this.spawnAnts(toCount(config.antCount));
    this.foodSources = this.placeFood(
      toCount(config.foodSourceCount),
      toCount(config.foodPerSource),
    );
  }

  /** Advances the simulation by one step using the given live config. */
  step(config: SimConfig): void {
    for (const ant of this.ants) stepAnt(ant, this, config);
    this.foodTrail.evaporateAndDiffuse(config.evaporation, config.diffusion);
    this.homeTrail.evaporateAndDiffuse(config.evaporation, config.diffusion);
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

  private spawnAnts(count: number): Ant[] {
    return Array.from({ length: count }, () => ({
      x: this.nest.x,
      y: this.nest.y,
      angle: this.random() * Math.PI * 2,
      carryingFood: false,
      stepsSinceTarget: 0,
      nestOffsetX: 0,
      nestOffsetY: 0,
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
      sources.push({ ...candidate, radius: FOOD_RADIUS, initialAmount: amount, amount });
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
