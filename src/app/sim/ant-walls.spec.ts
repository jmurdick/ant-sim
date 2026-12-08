import { Ant } from './ant';
import { AntSurroundings, stepAnt } from './ant-behavior';
import { FoodSource } from './food-source';
import { ObstacleGrid } from './obstacle-grid';
import { PheromoneGrid } from './pheromone-grid';
import { DEFAULT_CONFIG, SimConfig } from './sim-config';

const CELL = 4;
/** The wall is the column of cells covering x in [104, 108). */
const WALL_COL = 26;
const WALL_LEFT_EDGE = WALL_COL * CELL;
const SPEED = 1.4;
/** The test world is 200 × 200 in 4-unit cells. */
const GRID_CELLS = 50;

const config: SimConfig = {
  ...DEFAULT_CONFIG,
  antSpeed: SPEED,
  wanderStrength: 0,
  navigationError: 0,
};

function surroundings(foodSources: FoodSource[] = []): AntSurroundings {
  return {
    nest: { x: -1000, y: -1000, radius: 10, foodStored: 0 },
    foodSources,
    foodTrail: new PheromoneGrid(200, 200, CELL),
    homeTrail: new PheromoneGrid(200, 200, CELL),
    obstacles: new ObstacleGrid(200, 200, CELL),
    width: 200,
    height: 200,
    random: () => 0.5,
  };
}

/** A vertical wall one cell thick from the top of the world to the bottom. */
function withVerticalWall(world: AntSurroundings, col = WALL_COL): AntSurroundings {
  world.obstacles.block(Array.from({ length: GRID_CELLS }, (_, row) => ({ col, row })));
  return world;
}

function antAt(x: number, y: number, angle: number): Ant {
  return {
    x,
    y,
    angle,
    carryingFood: false,
    inNest: false,
    stepsSinceTarget: 0,
    nestOffsetX: 0,
    nestOffsetY: 0,
    wallSide: 0,
    wallHitDistance: 0,
    detourSteps: 0,
  };
}

describe('stepAnt with walls', () => {
  it('stepAnt_headingStraightIntoWall_staysOutAndTurnsBack', () => {
    const world = withVerticalWall(surroundings());
    const ant = antAt(WALL_LEFT_EDGE - 0.5, 100, 0);

    stepAnt(ant, world, config);

    expect({ x: ant.x, angle: ant.angle }).toEqual({ x: WALL_LEFT_EDGE - 0.5, angle: Math.PI });
  });

  it('stepAnt_hittingWallAtAnAngle_slidesAlongIt', () => {
    const world = withVerticalWall(surroundings());
    const ant = antAt(WALL_LEFT_EDGE - 0.5, 100, -Math.PI / 4);

    stepAnt(ant, world, config);

    expect({
      x: ant.x,
      movedUp: ant.y < 100,
      inWall: world.obstacles.isBlockedAt(ant.x, ant.y),
    }).toEqual({ x: WALL_LEFT_EDGE - 0.5, movedUp: true, inWall: false });
  });

  it('stepAnt_inACorner_turnsAround', () => {
    const world = withVerticalWall(surroundings());
    world.obstacles.block(Array.from({ length: GRID_CELLS }, (_, col) => ({ col, row: 24 })));
    const ant = antAt(WALL_LEFT_EDGE - 0.5, 24 * CELL - 0.5, Math.PI / 4);

    stepAnt(ant, world, config);

    expect({ x: ant.x, y: ant.y, angle: ant.angle }).toEqual({
      x: WALL_LEFT_EDGE - 0.5,
      y: 24 * CELL - 0.5,
      angle: Math.PI / 4 + Math.PI,
    });
  });

  it('stepAnt_wallPaintedOnTheAnt_letsItWalkOut', () => {
    const world = withVerticalWall(surroundings());
    const ant = antAt(WALL_LEFT_EDGE + 1, 100, 0);

    stepAnt(ant, world, config);

    expect(ant.x).toBeCloseTo(WALL_LEFT_EDGE + 1 + SPEED, 6);
  });

  describe('scent at a sensor tip', () => {
    // The left sensor (45° up from east, 14 ahead) ends at x ≈ 110, inside column 27.
    const sensor = {
      x: 100 + Math.cos(-Math.PI / 4) * config.sensorDistance,
      y: 100 + Math.sin(-Math.PI / 4) * config.sensorDistance,
    };
    const scentAtLeftSensor = (world: AntSurroundings): Ant => {
      world.foodTrail.deposit(sensor.x, sensor.y, 5);
      const ant = antAt(100, 100, 0);
      stepAnt(ant, world, { ...config, sensorAngleDeg: 45 });
      return ant;
    };

    it('stepAnt_scentInOpenGround_turnsTowardIt', () => {
      const ant = scentAtLeftSensor(surroundings());

      expect(ant.angle).toBeLessThan(0);
    });

    it('stepAnt_scentInsideAWall_isNotSmelled', () => {
      const ant = scentAtLeftSensor(withVerticalWall(surroundings(), WALL_COL + 1));

      expect(ant.angle).toBe(0);
    });
  });

  describe('food within reach', () => {
    // Food straight above the ant, so seeing it means turning up (a negative angle).
    const food = (): FoodSource => ({ x: 100, y: 60, radius: 16, amount: 5, initialAmount: 5 });
    /** A horizontal wall between the ant (y 100) and the food (y 60): row 21 covers y 84–88. */
    const wallBetween = Array.from({ length: GRID_CELLS }, (_, col) => ({ col, row: 21 }));

    it('stepAnt_foodInView_turnsTowardIt', () => {
      const ant = antAt(100, 100, 0);

      stepAnt(ant, surroundings([food()]), config);

      expect(ant.angle).toBeLessThan(0);
    });

    it('stepAnt_foodBehindAWall_doesNotTurn', () => {
      const world = surroundings([food()]);
      world.obstacles.block(wallBetween);
      const ant = antAt(100, 100, 0);

      stepAnt(ant, world, config);

      expect(ant.angle).toBe(0);
    });
  });

  it('stepAnt_slidingDownAlongAWall_staysOut', () => {
    const world = withVerticalWall(surroundings());
    const ant = antAt(WALL_LEFT_EDGE - 0.5, 100, Math.PI / 4);

    stepAnt(ant, world, config);

    expect({ x: ant.x, movedDown: ant.y > 100 }).toEqual({
      x: WALL_LEFT_EDGE - 0.5,
      movedDown: true,
    });
  });

  it('stepAnt_carryingFoodHomeThroughAWall_staysOut', () => {
    const world = withVerticalWall(surroundings());
    // Believes the nest is 200 to the east, straight through the wall.
    const ant = { ...antAt(WALL_LEFT_EDGE - 0.5, 100, 0), carryingFood: true, nestOffsetX: -200 };

    stepAnt(ant, world, config);

    expect(world.obstacles.isBlockedAt(ant.x, ant.y)).toBe(false);
  });

  describe('walking round a wall on the way home', () => {
    /** Within WALL_PROBE_DISTANCE (12) of the wall, so the wall counts as in the way. */
    const NEAR_WALL_X = WALL_LEFT_EDGE - 8;
    const HOME_DISTANCE = 200;
    /** Path-integration offset for a home HOME_DISTANCE due east (offsets point nest → ant). */
    const HOME_200_EAST = -HOME_DISTANCE;
    const PICKS_SIDE_PLUS = () => 0.1;
    const PICKS_SIDE_MINUS = () => 0.9;
    /** Steps since the ant last touched food: any count well inside trailMemory. */
    const TRIP_SO_FAR = 50;

    /** Loaded, no scent anywhere, and home lies due east, straight through the wall. */
    const homingAnt = (overrides: Partial<Ant> = {}): Ant => ({
      ...antAt(NEAR_WALL_X, 100, 0),
      carryingFood: true,
      nestOffsetX: HOME_200_EAST,
      ...overrides,
    });

    it.each([
      { random: PICKS_SIDE_PLUS, side: 1, turn: 'south' },
      { random: PICKS_SIDE_MINUS, side: -1, turn: 'north' },
    ])('stepAnt_wayHomeBlocked_turnsAlongTheWallOnSide $side', ({ random, side }) => {
      const ant = homingAnt();

      stepAnt(ant, { ...withVerticalWall(surroundings()), random }, config);

      expect({ wallSide: ant.wallSide, angle: ant.angle }).toEqual({
        wallSide: side,
        angle: side * config.turnRate,
      });
    });

    it.each([1, -1] as const)('stepAnt_side%sAlreadyChosen_keepsIt', (side) => {
      // The random source would pick the other side, so keeping it shows it wasn't re-picked.
      const random = side === 1 ? PICKS_SIDE_MINUS : PICKS_SIDE_PLUS;
      const ant = homingAnt({ wallSide: side });

      stepAnt(ant, { ...withVerticalWall(surroundings()), random }, config);

      expect(ant.wallSide).toBe(side);
    });

    it('stepAnt_wayHomeClear_headsHomeWithoutChoosingASide', () => {
      const ant = homingAnt();

      stepAnt(ant, surroundings(), config);

      expect({ wallSide: ant.wallSide, angle: ant.angle }).toEqual({ wallSide: 0, angle: 0 });
    });

    it('stepAnt_leftTheWall_headsHomeAndKeepsItsSideForTheTrip', () => {
      const ant = homingAnt({ wallSide: 1 });

      stepAnt(ant, surroundings(), config);

      expect({ wallSide: ant.wallSide, angle: ant.angle }).toEqual({ wallSide: 1, angle: 0 });
    });

    it('stepAnt_followingIntoACorner_turnsAwayFromTheWallAhead', () => {
      // Walking north with the east wall on its right (side -1), it meets a wall just north of
      // it: a corner, so it turns away from the wall ahead, toward the west.
      const world = withVerticalWall(surroundings());
      world.obstacles.block(Array.from({ length: GRID_CELLS }, (_, col) => ({ col, row: 24 })));
      const ant = homingAnt({
        y: 108,
        angle: -Math.PI / 2,
        wallSide: -1,
        wallHitDistance: HOME_DISTANCE,
      });

      stepAnt(ant, world, config);

      // Facing north, turning toward west is anticlockwise: the angle goes down by one turn step.
      expect(ant.angle).toBeCloseTo(-Math.PI / 2 - config.turnRate, 9);
    });

    it('stepAnt_walkingAlongAWall_doesNotAgeItsTrail', () => {
      const ant = homingAnt({ stepsSinceTarget: TRIP_SO_FAR });

      stepAnt(ant, withVerticalWall(surroundings()), config);

      expect(ant.stepsSinceTarget).toBe(TRIP_SO_FAR);
    });

    it('stepAnt_detourBudgetUsedUp_agesItsTrailAgain', () => {
      const ant = homingAnt({ stepsSinceTarget: TRIP_SO_FAR, detourSteps: config.trailMemory });

      stepAnt(ant, withVerticalWall(surroundings()), config);

      expect(ant.stepsSinceTarget).toBe(TRIP_SO_FAR + 1);
    });

    it('stepAnt_deliveringFood_resetsItsDetourBudget', () => {
      const atNest = { x: 100, y: 100 };
      const world = { ...surroundings(), nest: { ...atNest, radius: 10, foodStored: 0 } };
      const ant = homingAnt({ ...atNest, detourSteps: config.trailMemory });

      stepAnt(ant, world, config);

      expect(ant.detourSteps).toBe(0);
    });

    it('stepAnt_wayHomeClear_agesItsTrailByOneStep', () => {
      const ant = homingAnt({ stepsSinceTarget: TRIP_SO_FAR });

      stepAnt(ant, surroundings(), config);

      expect(ant.stepsSinceTarget).toBe(TRIP_SO_FAR + 1);
    });

    it('stepAnt_wayHomeClearButFartherThanWhereItHitTheWall_keepsFollowingTheWall', () => {
      // As at the mouth of a V: the straight line home is clear, but it leads back into the V.
      const ant = homingAnt({ wallSide: 1, wallHitDistance: HOME_DISTANCE / 2 });

      stepAnt(ant, surroundings(), config);

      // Still following: no wall on its right any more, so it turns back toward where it was.
      expect({ wallHitDistance: ant.wallHitDistance, angle: ant.angle }).toEqual({
        wallHitDistance: HOME_DISTANCE / 2,
        angle: -config.turnRate,
      });
    });

    it('stepAnt_wayHomeClearAndCloserThanWhereItHitTheWall_leavesTheWall', () => {
      const ant = homingAnt({ wallSide: 1, wallHitDistance: HOME_DISTANCE * 2 });

      stepAnt(ant, surroundings(), config);

      expect({ wallHitDistance: ant.wallHitDistance, angle: ant.angle }).toEqual({
        wallHitDistance: 0,
        angle: 0,
      });
    });

    it('stepAnt_followingAWallWithHomeScentAround_keepsFollowingTheWall', () => {
      // Scent ahead would keep it straight; following the wall turns it back toward the wall.
      const world = surroundings();
      world.homeTrail.deposit(NEAR_WALL_X + 14, 100, 5);
      const ant = homingAnt({ wallSide: 1, wallHitDistance: HOME_DISTANCE / 2 });

      stepAnt(ant, world, config);

      expect(ant.angle).toBeCloseTo(-config.turnRate, 9);
    });

    it('stepAnt_deliveringFood_forgetsItsWallSide', () => {
      const atNest = { x: 100, y: 100 };
      const world = { ...surroundings(), nest: { ...atNest, radius: 10, foodStored: 0 } };
      const ant = homingAnt({ ...atNest, wallSide: 1, wallHitDistance: HOME_DISTANCE });

      stepAnt(ant, world, config);

      expect({ wallSide: ant.wallSide, wallHitDistance: ant.wallHitDistance }).toEqual({
        wallSide: 0,
        wallHitDistance: 0,
      });
    });
  });
});
