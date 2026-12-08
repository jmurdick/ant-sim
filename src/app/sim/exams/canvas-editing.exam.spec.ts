import { seededRandom } from '../random';
import { World } from '../world';
import { config } from './exam-config';
import { stepUntil } from './step-until';

const EMPTY = config({ foodSourceCount: 0 });
const STEP_BUDGET = 6000;
const DELIVERIES_BEFORE_MOVE = 5;

describe('canvas editing exams (roadmap 1.2)', () => {
  it('step_handPlacedPile_isFoundAndCollected', () => {
    const world = new World(EMPTY, seededRandom(42));
    world.addFood(world.nest.x + 200, world.nest.y - 120, 50);

    stepUntil(world, EMPTY, () => world.nest.foodStored > 0, STEP_BUDGET);

    expect(world.nest.foodStored).toBeGreaterThan(0);
  });

  it('step_afterNestMoves_deliveriesContinue', () => {
    const world = new World(config(), seededRandom(42));
    stepUntil(world, config(), () => world.nest.foodStored >= DELIVERIES_BEFORE_MOVE, STEP_BUDGET);
    const storedAtMove = world.nest.foodStored;
    if (storedAtMove < DELIVERIES_BEFORE_MOVE) throw new Error('setup: colony never delivered');
    if (!world.moveNest(world.nest.x - 150, world.nest.y + 100)) throw new Error('setup: move');

    stepUntil(world, config(), () => world.nest.foodStored > storedAtMove, STEP_BUDGET);

    expect(world.nest.foodStored).toBeGreaterThan(storedAtMove);
  }, 20_000);
});
