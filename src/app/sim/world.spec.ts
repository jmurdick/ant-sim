import { seededRandom } from './random';
import { DEFAULT_CONFIG, SimConfig } from './sim-config';
import { World } from './world';

const config = (overrides: Partial<SimConfig> = {}): SimConfig => ({
  ...DEFAULT_CONFIG,
  ...overrides,
});
/** min(960, 640) * 0.3: the closest food may be placed to the nest. */
const MIN_FOOD_DISTANCE_FROM_NEST = 192;
const DELIVERY_STEP_BUDGET = 6000;
const HOMING_STEP_BUDGET = 1500;
const LOADED_ANTS = 20;
const ACCEPTABLE_LOST_FRACTION = 0.1;

/** A default world run until LOADED_ANTS carry food, then emptied so no new pickups happen. */
function worldWithLoadedAntsAndNoFoodLeft(seed: number): World {
  const world = new World(config(), seededRandom(seed));
  stepUntil(world, config(), () => world.stats().antsCarrying >= LOADED_ANTS, DELIVERY_STEP_BUDGET);
  if (world.stats().antsCarrying < LOADED_ANTS) throw new Error('setup: too few loaded ants');
  for (const food of world.foodSources) food.amount = 0;
  return world;
}

function stepUntil(world: World, cfg: SimConfig, done: () => boolean, maxSteps: number): void {
  for (let i = 0; i < maxSteps && !done(); i++) world.step(cfg);
}

describe('World', () => {
  it('constructor_antCount_spawnsThatManyAntsAtNest', () => {
    const world = new World(config({ antCount: 25 }), seededRandom(1));

    expect(world.ants.filter((a) => a.x === world.nest.x && a.y === world.nest.y)).toHaveLength(25);
  });

  it('constructor_foodSettings_totalsCountTimesAmount', () => {
    const world = new World(config({ foodSourceCount: 3, foodPerSource: 50 }), seededRandom(1));

    expect(world.stats().foodRemaining).toBe(150);
  });

  it.each([1, 2, 3])('constructor_seed%i_placesAllFoodAwayFromNest', (seed) => {
    const world = new World(config({ foodSourceCount: 4 }), seededRandom(seed));

    const closest = Math.min(
      ...world.foodSources.map((f) => Math.hypot(f.x - world.nest.x, f.y - world.nest.y)),
    );

    expect(closest).toBeGreaterThanOrEqual(MIN_FOOD_DISTANCE_FROM_NEST);
  });

  it('constructor_invalidCounts_areTreatedAsZero', () => {
    const world = new World(config({ antCount: -5, foodSourceCount: Number.NaN }), seededRandom(1));

    expect(world.stats()).toMatchObject({ antCount: 0, foodRemaining: 0 });
  });

  it('constructor_sameSeed_producesIdenticalWorld', () => {
    const a = new World(config(), seededRandom(7));
    const b = new World(config(), seededRandom(7));

    expect({ food: b.foodSources, ants: b.ants }).toEqual({ food: a.foodSources, ants: a.ants });
  });

  it('step_antStandingOnFood_picksUpOneUnit', () => {
    const cfg = config({
      antCount: 1,
      foodSourceCount: 1,
      foodPerSource: 5,
      antSpeed: 0.3,
      wanderStrength: 0,
    });
    const world = new World(cfg, seededRandom(2));
    const [food] = world.foodSources;
    Object.assign(world.ants[0], { x: food.x, y: food.y, inNest: false });

    world.step(cfg);

    expect(food.amount).toBe(4);
  });

  it('step_antCarryingFoodAtNest_dropsItIntoNest', () => {
    const cfg = config({ antCount: 1, antSpeed: 0.3, wanderStrength: 0 });
    const world = new World(cfg, seededRandom(3));
    world.ants[0].carryingFood = true;

    world.step(cfg);

    expect(world.nest.foodStored).toBe(1);
  });

  it('step_searchingAnt_laysHomeTrailNotFoodTrail', () => {
    const cfg = config({ antCount: 1, evaporation: 0, diffusion: 0 });
    const world = new World(cfg, seededRandom(4));

    world.step(cfg);

    expect({ home: world.homeTrail.total() > 0, food: world.foodTrail.total() }).toEqual({
      home: true,
      food: 0,
    });
  });

  it('step_once_incrementsTick', () => {
    const world = new World(config({ antCount: 1 }), seededRandom(5));

    world.step(config());

    expect(world.stats().tick).toBe(1);
  });

  it('isFinished_allFoodDelivered_isTrue', () => {
    const world = new World(config({ foodSourceCount: 1, foodPerSource: 1 }), seededRandom(6));
    world.foodSources[0].amount = 0;

    expect(world.isFinished()).toBe(true);
  });

  it('isFinished_antStillCarrying_isFalse', () => {
    const world = new World(config({ foodSourceCount: 1, foodPerSource: 1 }), seededRandom(6));
    world.foodSources[0].amount = 0;
    world.ants[0].carryingFood = true;

    expect(world.isFinished()).toBe(false);
  });

  // Phase 1.1 exam: with every trail gone, loaded ants must still get home.
  it.each([42, 7, 2026])(
    'step_trailsGoneSeed%i_everyCarryingAntStillReachesNest',
    (seed) => {
      const world = worldWithLoadedAntsAndNoFoodLeft(seed);

      stepUntil(world, config({ evaporation: 1 }), () => world.isFinished(), HOMING_STEP_BUDGET);

      expect(world.stats().antsCarrying).toBe(0);
    },
    20_000,
  );

  it('step_trailsGoneAtMaxNavigationError_atMostTenPercentStayLost', () => {
    const world = worldWithLoadedAntsAndNoFoodLeft(42);
    const noisyNoTrails = config({ evaporation: 1, navigationError: 1 });

    stepUntil(world, noisyNoTrails, () => world.isFinished(), HOMING_STEP_BUDGET);

    expect(world.stats().antsCarrying).toBeLessThanOrEqual(LOADED_ANTS * ACCEPTABLE_LOST_FRACTION);
  }, 20_000);

  // Heilmeier pre-merge exam: with default settings, emergent foraging must deliver food.
  it.each([42, 7, 2026])(
    'step_defaultConfigSeed%i_deliversFoodWithinBudget',
    (seed) => {
      const world = new World(config(), seededRandom(seed));

      stepUntil(world, config(), () => world.nest.foodStored > 0, DELIVERY_STEP_BUDGET);

      expect(world.nest.foodStored).toBeGreaterThan(0);
    },
    20_000,
  );
});
