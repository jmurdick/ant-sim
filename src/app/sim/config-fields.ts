import { SimConfig } from './sim-config';

export type NumericConfigKey = {
  [K in keyof SimConfig]: SimConfig[K] extends number ? K : never;
}[keyof SimConfig];

export type BooleanConfigKey = {
  [K in keyof SimConfig]: SimConfig[K] extends boolean ? K : never;
}[keyof SimConfig];

export type ConfigGroup = 'Colony' | 'Ants' | 'Pheromones' | 'Food' | 'Simulation';

/** Describes one slider in the configuration panel. */
export interface NumericConfigField {
  key: NumericConfigKey;
  label: string;
  hint: string;
  group: ConfigGroup;
  min: number;
  max: number;
  step: number;
  /** True when the value only takes effect after Reset (it changes what exists in the world). */
  appliesOnReset: boolean;
}

export interface BooleanConfigField {
  key: BooleanConfigKey;
  label: string;
}

export const CONFIG_GROUPS: readonly ConfigGroup[] = [
  'Colony',
  'Ants',
  'Pheromones',
  'Food',
  'Simulation',
];

export const NUMERIC_FIELDS: readonly NumericConfigField[] = [
  {
    key: 'antCount',
    label: 'Ant count',
    hint: 'Ants spawned at the nest',
    group: 'Colony',
    min: 10,
    max: 2000,
    step: 10,
    appliesOnReset: true,
  },
  {
    key: 'releaseRate',
    label: 'Release rate',
    hint: 'Ants leaving the nest per step until all are out',
    group: 'Colony',
    min: 0.1,
    max: 20,
    step: 0.1,
    appliesOnReset: false,
  },
  {
    key: 'antSpeed',
    label: 'Speed',
    hint: 'Distance an ant moves per step',
    group: 'Ants',
    min: 0.3,
    max: 4,
    step: 0.1,
    appliesOnReset: false,
  },
  {
    key: 'wanderStrength',
    label: 'Wander',
    hint: 'Random turn per step (radians)',
    group: 'Ants',
    min: 0,
    max: 1,
    step: 0.01,
    appliesOnReset: false,
  },
  {
    key: 'sensorAngleDeg',
    label: 'Sensor angle',
    hint: 'Angle of the left/right sensors (degrees)',
    group: 'Ants',
    min: 5,
    max: 90,
    step: 1,
    appliesOnReset: false,
  },
  {
    key: 'sensorDistance',
    label: 'Sensor distance',
    hint: 'How far ahead an ant smells',
    group: 'Ants',
    min: 4,
    max: 40,
    step: 1,
    appliesOnReset: false,
  },
  {
    key: 'turnRate',
    label: 'Turn rate',
    hint: 'Turn toward stronger scent per step (radians)',
    group: 'Ants',
    min: 0.02,
    max: 1,
    step: 0.01,
    appliesOnReset: false,
  },
  {
    key: 'navigationError',
    label: 'Navigation error',
    hint: 'Random error per step in the sense of where home is (radians)',
    group: 'Ants',
    min: 0,
    max: 1,
    step: 0.01,
    appliesOnReset: false,
  },
  {
    key: 'depositRate',
    label: 'Deposit',
    hint: 'Pheromone laid per step when fresh',
    group: 'Pheromones',
    min: 0,
    max: 10,
    step: 0.1,
    appliesOnReset: false,
  },
  {
    key: 'trailMemory',
    label: 'Trail memory',
    hint: 'Steps after leaving nest/food before deposits fade out',
    group: 'Pheromones',
    min: 50,
    max: 2000,
    step: 10,
    appliesOnReset: false,
  },
  {
    key: 'evaporation',
    label: 'Evaporation',
    hint: 'Fraction lost per step',
    group: 'Pheromones',
    min: 0,
    max: 0.05,
    step: 0.001,
    appliesOnReset: false,
  },
  {
    key: 'diffusion',
    label: 'Diffusion',
    hint: 'Fraction blended with neighbours per step',
    group: 'Pheromones',
    min: 0,
    max: 0.5,
    step: 0.01,
    appliesOnReset: false,
  },
  {
    key: 'foodSourceCount',
    label: 'Food sources',
    hint: 'Number of piles in a random world (🎲 New world)',
    group: 'Food',
    min: 1,
    max: 10,
    step: 1,
    appliesOnReset: true,
  },
  {
    key: 'foodPerSource',
    label: 'Food per source',
    hint: 'Units in each pile',
    group: 'Food',
    min: 10,
    max: 2000,
    step: 10,
    appliesOnReset: true,
  },
  {
    key: 'stepsPerFrame',
    label: 'Steps per frame',
    hint: 'Simulation speed multiplier',
    group: 'Simulation',
    min: 1,
    max: 10,
    step: 1,
    appliesOnReset: false,
  },
];

export const BOOLEAN_FIELDS: readonly BooleanConfigField[] = [
  { key: 'showFoodTrail', label: 'Show food trail' },
  { key: 'showHomeTrail', label: 'Show home trail' },
  { key: 'keyboardShortcuts', label: 'Keyboard shortcuts' },
];
