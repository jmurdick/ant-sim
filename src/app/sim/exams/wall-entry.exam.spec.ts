import { Point } from '../point';
import { seededRandom } from '../random';
import { DEFAULT_CONFIG } from '../sim-config';
import { World } from '../world';

type Segment = readonly [Point, Point];
/** Top and bottom bars plus a post left of the centre nest. */
const STANDING_WALLS: readonly Segment[] = [
  [
    { x: 200, y: 100 },
    { x: 760, y: 100 },
  ],
  [
    { x: 200, y: 540 },
    { x: 760, y: 540 },
  ],
  [
    { x: 380, y: 200 },
    { x: 380, y: 440 },
  ],
];
/** Painted mid-run across ground the ants are using, so some ants end up inside it. */
const WALL_OVER_ANTS: Segment = [
  { x: 580, y: 200 },
  { x: 580, y: 440 },
];
const WALL_OVER_ANTS_AT_STEP = 300;
const STEPS = 1500;

/**
 * Roadmap 1.3 exam: walls are solid. A default colony runs among walls, with one painted right
 * over ants mid-run; after each step, no ant that was outside every wall has walked into one.
 */
describe('wall entry exam (roadmap 1.3)', () => {
  it.each([1, 2, 3])(
    'step_seed%i_noAntEverWalksIntoAWall',
    (seed) => {
      const cfg = { ...DEFAULT_CONFIG, releaseRate: 5 };
      const world = new World(cfg, seededRandom(seed));
      for (const [from, to] of STANDING_WALLS) world.paintWall(from, to);
      let walkedIn = 0;
      for (let i = 0; i < STEPS; i++) {
        if (i === WALL_OVER_ANTS_AT_STEP) world.paintWall(WALL_OVER_ANTS[0], WALL_OVER_ANTS[1]);
        const wasInWall = world.ants.map((a) => world.obstacles.isBlockedAt(a.x, a.y));
        world.step(cfg);
        world.ants.forEach((a, n) => {
          if (!wasInWall[n] && world.obstacles.isBlockedAt(a.x, a.y)) walkedIn++;
        });
      }

      expect(walkedIn).toBe(0);
    },
    30_000,
  );
});
