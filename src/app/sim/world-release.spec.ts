import { seededRandom } from './random';
import { DEFAULT_CONFIG, SimConfig } from './sim-config';
import { World } from './world';

const config = (overrides: Partial<SimConfig> = {}): SimConfig => ({
  ...DEFAULT_CONFIG,
  ...overrides,
});

const outside = (world: World): number => world.ants.filter((ant) => !ant.inNest).length;

function stepTimes(world: World, cfg: SimConfig, steps: number): void {
  for (let i = 0; i < steps; i++) world.step(cfg);
}

describe('World ant release', () => {
  it('constructor_newWorld_everyAntWaitsInsideTheNest', () => {
    const world = new World(config({ antCount: 40 }), seededRandom(1));

    expect({ total: world.ants.length, outside: outside(world) }).toEqual({
      total: 40,
      outside: 0,
    });
  });

  // Fractional rates carry over: 2.5 × 4 steps = 10 ants; 0.5 × 7 = 3.5, so 3 ants.
  it.each([
    { rate: 1, steps: 10, expected: 10 },
    { rate: 2.5, steps: 4, expected: 10 },
    { rate: 0.5, steps: 7, expected: 3 },
    { rate: 0, steps: 10, expected: 0 },
  ])('step_rate$rate_for$steps_steps_releases$expected', ({ rate, steps, expected }) => {
    const cfg = config({ antCount: 100, releaseRate: rate });
    const world = new World(cfg, seededRandom(2));

    stepTimes(world, cfg, steps);

    expect(outside(world)).toBe(expected);
  });

  it('step_enoughSteps_releasesEveryAntAndNoMore', () => {
    const cfg = config({ antCount: 30, releaseRate: 4 });
    const world = new World(cfg, seededRandom(3));

    stepTimes(world, cfg, 20);

    expect(outside(world)).toBe(30);
  });

  it('step_antStillInside_staysOnTheNest', () => {
    const cfg = config({ antCount: 2, releaseRate: 1 });
    const world = new World(cfg, seededRandom(4));

    world.step(cfg);

    const waiting = world.ants.find((ant) => ant.inNest)!;
    expect({ x: waiting.x, y: waiting.y }).toEqual({ x: world.nest.x, y: world.nest.y });
  });

  it('step_releasedAnt_walksAwayFromTheNest', () => {
    const cfg = config({ antCount: 2, releaseRate: 1 });
    const world = new World(cfg, seededRandom(5));

    stepTimes(world, cfg, 5);

    const released = world.ants.find((ant) => !ant.inNest)!;
    expect(Math.hypot(released.x - world.nest.x, released.y - world.nest.y)).toBeGreaterThan(0);
  });

  it('step_nestMovedWhileAntsWait_releasesThemAtTheNewNest', () => {
    const cfg = config({ antCount: 2, releaseRate: 1, antSpeed: 1, foodSourceCount: 0 });
    const world = new World(cfg, seededRandom(6));
    if (!world.moveNest(100, 100)) throw new Error('setup: nest move rejected');

    world.step(cfg);

    // A released ant takes one step, so it ends up one antSpeed from where it left.
    const released = world.ants.find((ant) => !ant.inNest)!;
    expect(Math.hypot(released.x - 100, released.y - 100)).toBeCloseTo(cfg.antSpeed, 6);
  });

  it('step_rateRaisedMidRun_usesTheNewRateOnThatStep', () => {
    const alreadyReleased = 3;
    const newRate = 10;
    // Built and first stepped at 1 ant per step; the live config then changes, as from the panel.
    const world = new World(config({ antCount: 100, releaseRate: 1 }), seededRandom(7));
    stepTimes(world, config({ releaseRate: 1 }), alreadyReleased);

    world.step(config({ releaseRate: newRate }));

    expect(outside(world)).toBe(alreadyReleased + newRate);
  });
});
