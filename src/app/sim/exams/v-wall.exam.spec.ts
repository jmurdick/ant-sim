import { seededRandom } from '../random';
import { World } from '../world';
import { config } from './exam-config';
import { stepUntil } from './step-until';

/**
 * Exam for the V-shaped wall trap (reported 2026-12-08: loaded ants got trapped in a V of walls).
 *
 * Two walls meet in a V whose point faces the nest. Loaded ants stranded inside the V, with no
 * trails, have to walk out of its mouth and round an arm to get home: walking straight home
 * leads back into the V. Measured before the fix: 0 of 40 home on each of seeds 1–3.
 */
const NEST = { x: 760, y: 320 };
const V_POINT = { x: 560, y: 320 };
const V_ARM_ENDS = [
  { x: 340, y: 120 },
  { x: 340, y: 520 },
];
/** Ants start inside the V, this far in from the mouth, spread across it. */
const STRANDED_X = 420;
const SPREAD = { top: 260, bottom: 380 };
const LOADED_ANTS = 40;
const STEP_BUDGET = 4000;

/** Ants start out of the nest already, so the release rate doesn't matter. */
const CFG = config({ antCount: LOADED_ANTS, foodSourceCount: 0 });

function strandedInTheV(seed: number): World {
  const world = new World(CFG, seededRandom(seed), { nest: NEST, food: [], walls: [] });
  for (const end of V_ARM_ENDS) world.paintWall(end, V_POINT);
  world.ants.forEach((ant, i) => {
    const y = SPREAD.top + ((SPREAD.bottom - SPREAD.top) * i) / (LOADED_ANTS - 1);
    Object.assign(ant, {
      x: STRANDED_X,
      y,
      angle: 0,
      inNest: false,
      carryingFood: true,
      nestOffsetX: STRANDED_X - NEST.x,
      nestOffsetY: y - NEST.y,
    });
  });
  return world;
}

describe('V-shaped wall exam', () => {
  it.each([1, 2, 3])(
    'step_seed%i_everyAntStrandedInTheVGetsHome',
    (seed) => {
      const world = strandedInTheV(seed);

      stepUntil(world, CFG, () => world.nest.foodStored >= LOADED_ANTS, STEP_BUDGET);

      expect(world.nest.foodStored).toBe(LOADED_ANTS);
    },
    60_000,
  );
});
