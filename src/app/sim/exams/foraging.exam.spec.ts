import { seededRandom } from '../random';
import { World } from '../world';
import { config } from './exam-config';
import { stepUntil } from './step-until';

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

describe('foraging exams (v1 and roadmap 1.1)', () => {
  // v1 Heilmeier exam: with default settings, emergent foraging must deliver food.
  it.each([42, 7, 2026])(
    'step_defaultConfigSeed%i_deliversFoodWithinBudget',
    (seed) => {
      const world = new World(config(), seededRandom(seed));

      stepUntil(world, config(), () => world.nest.foodStored > 0, DELIVERY_STEP_BUDGET);

      expect(world.nest.foodStored).toBeGreaterThan(0);
    },
    20_000,
  );

  // Roadmap 1.1 exam: with every trail gone, loaded ants must still get home.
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
});
