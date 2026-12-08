/**
 * Every tunable value of the simulation. Distances are in world units (pixels at 1:1 scale).
 * Labels, ranges and which values apply only on reset live in config-fields.ts.
 */
export interface SimConfig {
  antCount: number;
  releaseRate: number;
  antSpeed: number;
  wanderStrength: number;
  sensorAngleDeg: number;
  sensorDistance: number;
  turnRate: number;
  navigationError: number;
  depositRate: number;
  trailMemory: number;
  evaporation: number;
  diffusion: number;
  foodSourceCount: number;
  foodPerSource: number;
  stepsPerFrame: number;
  showFoodTrail: boolean;
  showHomeTrail: boolean;
  keyboardShortcuts: boolean;
}

export const DEFAULT_CONFIG: Readonly<SimConfig> = {
  antCount: 300,
  releaseRate: 1,
  antSpeed: 1.4,
  wanderStrength: 0.25,
  sensorAngleDeg: 35,
  sensorDistance: 14,
  turnRate: 0.3,
  navigationError: 0.1,
  depositRate: 1.5,
  trailMemory: 400,
  evaporation: 0.006,
  diffusion: 0.1,
  foodSourceCount: 4,
  foodPerSource: 300,
  stepsPerFrame: 2,
  showFoodTrail: true,
  showHomeTrail: true,
  keyboardShortcuts: true,
};
