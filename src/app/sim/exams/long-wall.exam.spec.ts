import { seededRandom } from '../random';
import { DEFAULT_CONFIG, SimConfig } from '../sim-config';
import { PHEROMONE_CELL_SIZE, World } from '../world';
import { WorldLayout } from '../world-layout';

/**
 * Exam for wall following (reported 2026-12-08: loaded ants piled up behind a long wall).
 *
 * Loaded ants are stranded beside a long wall with no trails to follow, so only their sense of
 * where home is (path integration) can bring them back, and the way home goes round an end of
 * the wall. The nest is close behind the wall, so most ants' way home crosses it at a steep
 * angle. Measured: 0 of 40 delivered before wall following; also 0 with a first version that
 * turned 90° off the direction home instead of walking along the wall's face.
 */
const NEST = { x: 330, y: 320 };
/** A wall x 400–416, y 60–580, leaving a 60-unit way round at the top and the bottom. */
const WALL = { x: 400, width: 16, top: 60, bottom: 580 };
const STRANDED_X = 440;
/** Ants are spread evenly down the wall, this far in from each end. */
const END_MARGIN = 20;
const LOADED_ANTS = 40;
const STEP_BUDGET = 4000;

const cellsFrom = (start: number, length: number): number[] =>
  Array.from({ length: length / PHEROMONE_CELL_SIZE }, (_, i) => start / PHEROMONE_CELL_SIZE + i);

function longWallLayout(): WorldLayout {
  const cols = cellsFrom(WALL.x, WALL.width);
  const rows = cellsFrom(WALL.top, WALL.bottom - WALL.top);
  return { nest: NEST, food: [], walls: cols.flatMap((col) => rows.map((row) => ({ col, row }))) };
}

/** A world whose ants are all out, carrying food, spread down the far side of the wall. */
function strandedColony(seed: number, cfg: SimConfig): World {
  const world = new World(cfg, seededRandom(seed), longWallLayout());
  const spread = WALL.bottom - WALL.top - 2 * END_MARGIN;
  world.ants.forEach((ant, i) => {
    const y = WALL.top + END_MARGIN + (spread * i) / (LOADED_ANTS - 1);
    Object.assign(ant, {
      x: STRANDED_X,
      y,
      angle: Math.PI,
      inNest: false,
      carryingFood: true,
      nestOffsetX: STRANDED_X - NEST.x,
      nestOffsetY: y - NEST.y,
    });
  });
  return world;
}

describe('long wall between loaded ants and the nest', () => {
  it.each([1, 2, 3])(
    'step_seed%i_everyStrandedAntFindsItsWayRoundTheWall',
    (seed) => {
      const cfg: SimConfig = { ...DEFAULT_CONFIG, antCount: LOADED_ANTS, releaseRate: 0.1 };
      const world = strandedColony(seed, cfg);

      for (let i = 0; i < STEP_BUDGET && world.nest.foodStored < LOADED_ANTS; i++) {
        world.step(cfg);
      }

      expect(world.nest.foodStored).toBe(LOADED_ANTS);
    },
    30_000,
  );
});
