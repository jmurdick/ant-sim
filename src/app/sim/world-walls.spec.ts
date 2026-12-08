import { seededRandom } from './random';
import { DEFAULT_CONFIG, SimConfig } from './sim-config';
import { World, WORLD_HEIGHT } from './world';

const config = (overrides: Partial<SimConfig> = {}): SimConfig => ({
  ...DEFAULT_CONFIG,
  ...overrides,
});
const EMPTY = config({ foodSourceCount: 0 });
const emptyWorld = (): World => new World(EMPTY, seededRandom(1));
const dot = (x: number, y: number) => ({ from: { x, y }, to: { x, y } });

type Segment = readonly [{ x: number; y: number }, { x: number; y: number }];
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

describe('World walls', () => {
  it('paintWall_dot_blocksThatSpot', () => {
    const world = emptyWorld();
    const { from, to } = dot(100, 100);

    const changed = world.paintWall(from, to);

    expect({ changed, blocked: world.obstacles.isBlockedAt(100, 100) }).toEqual({
      changed: true,
      blocked: true,
    });
  });

  it('paintWall_overTheNest_leavesTheNestClear', () => {
    const world = emptyWorld();
    const { from, to } = dot(world.nest.x, world.nest.y);

    world.paintWall(from, to);

    expect(world.obstacles.isBlockedAt(world.nest.x, world.nest.y)).toBe(false);
  });

  it('paintWall_overAPile_leavesThePileClear', () => {
    const world = emptyWorld();
    world.addFood(700, 500, 10);

    world.paintWall({ x: 650, y: 500 }, { x: 750, y: 500 });

    expect({
      pileCentre: world.obstacles.isBlockedAt(700, 500),
      lineEnd: world.obstacles.isBlockedAt(650, 500),
    }).toEqual({ pileCentre: false, lineEnd: true });
  });

  it('eraseWall_overAWall_clearsIt', () => {
    const world = emptyWorld();
    world.paintWall({ x: 100, y: 100 }, { x: 200, y: 100 });

    const changed = world.eraseWall({ x: 100, y: 100 }, { x: 200, y: 100 });

    expect({ changed, walls: world.obstacles.blockedCells() }).toEqual({
      changed: true,
      walls: [],
    });
  });

  it('addFood_onAWall_isRejected', () => {
    const world = emptyWorld();
    const { from, to } = dot(100, 100);
    world.paintWall(from, to);

    const piles = world.foodSources.length;

    const added = world.addFood(100, 100, 10);

    expect({ added, piles: world.foodSources.length }).toEqual({ added: false, piles });
  });

  it('moveNest_ontoAWall_isRejected', () => {
    const world = emptyWorld();
    const { from, to } = dot(100, 100);
    world.paintWall(from, to);

    const before = { x: world.nest.x, y: world.nest.y };

    const moved = world.moveNest(100, 100);

    expect({ moved, nest: { x: world.nest.x, y: world.nest.y } }).toEqual({
      moved: false,
      nest: before,
    });
  });

  it('constructor_withLayout_rebuildsTheWalls', () => {
    const edited = emptyWorld();
    edited.paintWall({ x: 100, y: 100 }, { x: 300, y: 100 });

    const rebuilt = new World(EMPTY, seededRandom(2), edited.layout());

    expect(rebuilt.obstacles.blockedCells()).toEqual(edited.obstacles.blockedCells());
  });

  it('step_trailNextToAWall_doesNotSpreadThroughIt', () => {
    const cfg = config({ antCount: 0, foodSourceCount: 0, evaporation: 0, diffusion: 0.5 });
    const world = new World(cfg, seededRandom(3));
    // The brush walls x 192–208; the trail starts left of it.
    world.paintWall({ x: 200, y: 0 }, { x: 200, y: WORLD_HEIGHT });
    world.foodTrail.deposit(180, 300, 50);

    for (let i = 0; i < 200; i++) world.step(cfg);

    expect(world.foodTrail.sample(210, 300)).toBe(0);
  });

  // Exam: walls are solid. A default colony runs among walls, with some painted right over ants
  // mid-run; after each step, no ant that was outside every wall has walked into one.
  it.each([1, 2, 3])(
    'step_seed%i_noAntEverWalksIntoAWall',
    (seed) => {
      const cfg = config({ releaseRate: 5 });
      const world = new World(cfg, seededRandom(seed));
      for (const [from, to] of STANDING_WALLS) world.paintWall(from, to);
      let walkedIn = 0;
      for (let i = 0; i < 1500; i++) {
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
