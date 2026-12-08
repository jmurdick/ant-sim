import { Ant } from './ant';
import { AntSurroundings, SCENT_THRESHOLD, stepAnt } from './ant-behavior';
import { PheromoneGrid } from './pheromone-grid';
import { DEFAULT_CONFIG, SimConfig } from './sim-config';

const ANT_X = 100;
const ANT_Y = 100;
const SENSOR_DISTANCE = 12;
const SENSOR_ANGLE = Math.PI / 4;
const STRONG_SCENT = 5;
const NEST_FAR_AWAY = { x: -1000, y: -1000, radius: 10, foodStored: 0 };

const config: SimConfig = {
  ...DEFAULT_CONFIG,
  wanderStrength: 0,
  sensorAngleDeg: 45,
  sensorDistance: SENSOR_DISTANCE,
};

function surroundings(overrides: Partial<AntSurroundings> = {}): AntSurroundings {
  return {
    nest: { ...NEST_FAR_AWAY },
    foodSources: [],
    foodTrail: new PheromoneGrid(200, 200, 4),
    homeTrail: new PheromoneGrid(200, 200, 4),
    width: 200,
    height: 200,
    random: () => 0.5,
    ...overrides,
  };
}

function antFacingEast(overrides: Partial<Ant> = {}): Ant {
  return { x: ANT_X, y: ANT_Y, angle: 0, carryingFood: false, stepsSinceTarget: 0, ...overrides };
}

/** World point read by the sensor at the given angle offset from an east-facing ant. */
function sensorPoint(offset: number): { x: number; y: number } {
  return {
    x: ANT_X + SENSOR_DISTANCE * Math.cos(offset),
    y: ANT_Y + SENSOR_DISTANCE * Math.sin(offset),
  };
}

describe('stepAnt', () => {
  it('stepAnt_strongFoodScentOnLeft_turnsLeft', () => {
    const world = surroundings();
    const left = sensorPoint(-SENSOR_ANGLE);
    world.foodTrail.deposit(left.x, left.y, STRONG_SCENT);
    const ant = antFacingEast();

    stepAnt(ant, world, config);

    expect(ant.angle).toBeCloseTo(-config.turnRate, 6);
  });

  it('stepAnt_strongFoodScentOnRight_turnsRight', () => {
    const world = surroundings();
    const right = sensorPoint(SENSOR_ANGLE);
    world.foodTrail.deposit(right.x, right.y, STRONG_SCENT);
    const ant = antFacingEast();

    stepAnt(ant, world, config);

    expect(ant.angle).toBeCloseTo(config.turnRate, 6);
  });

  it('stepAnt_strongestScentAhead_keepsHeading', () => {
    const world = surroundings();
    const ahead = sensorPoint(0);
    world.foodTrail.deposit(ahead.x, ahead.y, STRONG_SCENT);
    const ant = antFacingEast();

    stepAnt(ant, world, config);

    expect(ant.angle).toBe(0);
  });

  it('stepAnt_scentBelowThreshold_keepsHeading', () => {
    const world = surroundings();
    const left = sensorPoint(-SENSOR_ANGLE);
    world.foodTrail.deposit(left.x, left.y, SCENT_THRESHOLD / 2);
    const ant = antFacingEast();

    stepAnt(ant, world, config);

    expect(ant.angle).toBe(0);
  });

  it('stepAnt_carryingFoodWithHomeScentOnLeft_followsHomeTrail', () => {
    const world = surroundings();
    const left = sensorPoint(-SENSOR_ANGLE);
    world.homeTrail.deposit(left.x, left.y, STRONG_SCENT);
    const ant = antFacingEast({ carryingFood: true });

    stepAnt(ant, world, config);

    expect(ant.angle).toBeCloseTo(-config.turnRate, 6);
  });

  it('stepAnt_searchingAntWithOnlyHomeScent_ignoresIt', () => {
    const world = surroundings();
    const left = sensorPoint(-SENSOR_ANGLE);
    world.homeTrail.deposit(left.x, left.y, STRONG_SCENT);
    const ant = antFacingEast();

    stepAnt(ant, world, config);

    expect(ant.angle).toBe(0);
  });

  it('stepAnt_crossingRightEdge_bouncesBackInside', () => {
    const world = surroundings();
    const ant = antFacingEast({ x: world.width - 0.1 });

    stepAnt(ant, world, config);

    expect(ant.x).toBeLessThanOrEqual(world.width);
    expect(Math.cos(ant.angle)).toBeLessThan(0);
  });

  it('stepAnt_depletedFoodUnderAnt_isNotPickedUp', () => {
    const food = { x: ANT_X, y: ANT_Y, radius: 16, initialAmount: 5, amount: 0 };
    const ant = antFacingEast();

    stepAnt(ant, surroundings({ foodSources: [food] }), config);

    expect(ant.carryingFood).toBe(false);
  });

  it('stepAnt_pastTrailMemory_laysNoPheromone', () => {
    const world = surroundings();
    const ant = antFacingEast({ stepsSinceTarget: config.trailMemory });

    stepAnt(ant, world, config);

    expect(world.homeTrail.total()).toBe(0);
  });
});
