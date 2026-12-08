import { Cell } from '../cell';
import { seededRandom } from '../random';
import { DEFAULT_CONFIG, SimConfig } from '../sim-config';
import { PHEROMONE_CELL_SIZE, World, WORLD_HEIGHT } from '../world';
import { WorldLayout } from '../world-layout';

/**
 * The classic double-bridge experiment: a wall between the nest and the food with two gaps. The
 * route through gap A is about 451 units long, through gap B about 639. Neither gap is on the
 * straight line from nest to food, so without working walls almost no traffic uses gap A.
 */
const NEST = { x: 300, y: 320 };
const FOOD = { x: 660, y: 320 };
const WALL_X = { from: 456, to: 504 };
const GAP_A = { from: 160, to: 208 };
const GAP_B = { from: 560, to: 608 };

const cellRange = (from: number, to: number): number[] =>
  Array.from(
    { length: (to - from) / PHEROMONE_CELL_SIZE },
    (_, i) => from / PHEROMONE_CELL_SIZE + i,
  );

function twoBridgeWalls(): Cell[] {
  const gapRows = new Set([...cellRange(GAP_A.from, GAP_A.to), ...cellRange(GAP_B.from, GAP_B.to)]);
  const walls: Cell[] = [];
  for (const col of cellRange(WALL_X.from, WALL_X.to)) {
    for (const row of cellRange(0, WORLD_HEIGHT)) if (!gapRows.has(row)) walls.push({ col, row });
  }
  return walls;
}

const LAYOUT: WorldLayout = { nest: NEST, food: [FOOD], walls: twoBridgeWalls() };
const CONFIG: SimConfig = { ...DEFAULT_CONFIG, foodPerSource: 5000 };
const STEPS = 4000;
/**
 * Measured 2026-12-08: 0.62 / 0.71 / 0.75 for seeds 1–3 with walls, about 0.01 with walls
 * switched off. A clear majority, so the shorter route wins. The run uses the default settings,
 * so retuning a default can move these numbers: if this fails after a tuning change, re-measure.
 */
const MIN_SHORT_ROUTE_SHARE = 0.55;
const EXAM_TIMEOUT_MS = 30_000;

/**
 * Ant-steps spent in the wall's strip of columns: in gap A, and in total (gap A, gap B, and
 * anywhere else, which is only possible if walls fail to block).
 */
function runTwoBridge(seed: number): { shortGap: number; stripSteps: number } {
  const world = new World(CONFIG, seededRandom(seed), LAYOUT);
  let shortGap = 0;
  let stripSteps = 0;
  for (let i = 0; i < STEPS; i++) {
    world.step(CONFIG);
    for (const ant of world.ants) {
      if (ant.inNest || ant.x < WALL_X.from || ant.x >= WALL_X.to) continue;
      stripSteps++;
      if (ant.y >= GAP_A.from && ant.y < GAP_A.to) shortGap++;
    }
  }
  return { shortGap, stripSteps };
}

describe('two-bridge experiment (roadmap 1.3 exam)', () => {
  it.each([1, 2, 3])(
    'step_seed%i_mostTrafficTakesTheShorterGap',
    (seed) => {
      const { shortGap, stripSteps } = runTwoBridge(seed);

      expect(stripSteps).toBeGreaterThan(0);
      expect(shortGap / stripSteps).toBeGreaterThanOrEqual(MIN_SHORT_ROUTE_SHARE);
    },
    EXAM_TIMEOUT_MS,
  );
});
