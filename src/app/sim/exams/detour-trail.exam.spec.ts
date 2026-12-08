import { seededRandom } from '../random';
import { DEFAULT_CONFIG } from '../sim-config';
import { World, WORLD_HEIGHT } from '../world';
import { stepUntil } from './step-until';

/**
 * Roadmap 1.4 exam: trails bend round walls.
 *
 * The scene reported on 2026-12-08: a wall nearly the full height of the world between the nest
 * and two piles, so the only ways through are narrow gaps at the top and bottom. Before 1.4 the
 * food trail faded before it got round the wall, so new foragers had nothing leading them to
 * the gaps. Measured before 1.4 (seeds 1–3, default settings, 10,000 steps): 137 + 167 + 105 =
 * 409 units delivered, and a food-trail strength of 13 + 44 + 34 = 91 on the nest side by the gaps.
 * With no wall, the same colony collects all 600 units in about 3,000 steps.
 *
 * Pass marks, set from those measurements before 1.4 was built: deliveries at least double, and
 * the food trail by the gaps at least five times as strong.
 */
const NEST = { x: 480, y: 320 };
const PILES = [
  { x: 180, y: 320 },
  { x: 180, y: 120 },
];
const WALL = { x: 360, top: 30, bottom: 610 };
const STEPS = 10_000;
const SEEDS = [1, 2, 3];

const DELIVERED_BEFORE = 409;
const NEST_SIDE_TRAIL_BEFORE = 91;
/** Ground on the nest side of the wall, by the gaps at its top and bottom ends. */
const BY_THE_GAPS = { left: 372, right: 452, gapDepth: 80 };

function wallScene(seed: number): World {
  const world = new World(DEFAULT_CONFIG, seededRandom(seed), {
    nest: NEST,
    food: PILES,
    walls: [],
  });
  world.paintWall({ x: WALL.x, y: WALL.top }, { x: WALL.x, y: WALL.bottom });
  return world;
}

/** Total food-trail strength on the nest side of the wall, near its top and bottom gaps. */
function foodTrailByTheGaps(world: World): number {
  let total = 0;
  for (let y = 0; y < WORLD_HEIGHT; y += 4) {
    const nearAGap = y < BY_THE_GAPS.gapDepth || y >= WORLD_HEIGHT - BY_THE_GAPS.gapDepth;
    if (!nearAGap) continue;
    for (let x = BY_THE_GAPS.left; x < BY_THE_GAPS.right; x += 4)
      total += world.foodTrail.sample(x, y);
  }
  return total;
}

interface SeedResult {
  seed: number;
  delivered: number;
  trailByTheGaps: number;
}

function runWallScene(seed: number): SeedResult {
  const world = wallScene(seed);
  stepUntil(world, DEFAULT_CONFIG, () => world.isFinished(), STEPS);
  const trailByTheGaps = Math.round(foodTrailByTheGaps(world));
  return { seed, delivered: world.nest.foodStored, trailByTheGaps };
}

const sum = (results: readonly SeedResult[], pick: (r: SeedResult) => number): number =>
  results.reduce((total, r) => total + pick(r), 0);

describe('detour trail exam (roadmap 1.4)', () => {
  let results: readonly SeedResult[] = [];

  beforeAll(() => {
    results = SEEDS.map(runWallScene);
    console.log('detour trail exam, per seed:', JSON.stringify(results));
  }, 300_000);

  it('step_longWallBetweenNestAndPiles_foodTrailReachesTheGapsOnTheNestSide', () => {
    expect(sum(results, (r) => r.trailByTheGaps)).toBeGreaterThanOrEqual(
      5 * NEST_SIDE_TRAIL_BEFORE,
    );
  });

  it('step_longWallBetweenNestAndPiles_deliveriesAtLeastDouble', () => {
    expect(sum(results, (r) => r.delivered)).toBeGreaterThanOrEqual(2 * DELIVERED_BEFORE);
  });
});
