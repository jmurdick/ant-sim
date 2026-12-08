import { Ant } from './ant';
import { AntSurroundings, HOME_SEARCH_RADIUS, SCENT_THRESHOLD, stepAnt } from './ant-behavior';
import { ObstacleGrid } from './obstacle-grid';
import { PheromoneGrid } from './pheromone-grid';
import { DEFAULT_CONFIG, SimConfig } from './sim-config';

const ANT_X = 100;
const ANT_Y = 100;
const SENSOR_DISTANCE = 12;
const SENSOR_ANGLE = Math.PI / 4;
const STRONG_SCENT = 5;
const NEST_FAR_AWAY = { x: -1000, y: -1000, radius: 10, foodStored: 0 };
const NEST_AROUND_ANT = { x: ANT_X, y: ANT_Y, radius: 10, foodStored: 0 };
/** A believed nest distance well outside HOME_SEARCH_RADIUS. */
const FAR_FROM_NEST = 200;

const config: SimConfig = {
  ...DEFAULT_CONFIG,
  wanderStrength: 0,
  navigationError: 0,
  sensorAngleDeg: 45,
  sensorDistance: SENSOR_DISTANCE,
};

function surroundings(overrides: Partial<AntSurroundings> = {}): AntSurroundings {
  return {
    nest: { ...NEST_FAR_AWAY },
    foodSources: [],
    foodTrail: new PheromoneGrid(200, 200, 4),
    homeTrail: new PheromoneGrid(200, 200, 4),
    obstacles: new ObstacleGrid(200, 200, 4),
    width: 200,
    height: 200,
    random: () => 0.5,
    ...overrides,
  };
}

function antFacingEast(overrides: Partial<Ant> = {}): Ant {
  return {
    x: ANT_X,
    y: ANT_Y,
    angle: 0,
    carryingFood: false,
    inNest: false,
    stepsSinceTarget: 0,
    nestOffsetX: 0,
    nestOffsetY: 0,
    wallSide: 0,
    wallHitDistance: 0,
    detourSteps: 0,
    ...overrides,
  };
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

  it('stepAnt_carryingNestBelievedSouth_turnsRightTowardIt', () => {
    const ant = antFacingEast({ carryingFood: true, nestOffsetY: -FAR_FROM_NEST });

    stepAnt(ant, surroundings(), config);

    expect(ant.angle).toBeCloseTo(config.turnRate, 6);
  });

  it('stepAnt_carryingNestBelievedNorth_turnsLeftTowardIt', () => {
    const ant = antFacingEast({ carryingFood: true, nestOffsetY: FAR_FROM_NEST });

    stepAnt(ant, surroundings(), config);

    expect(ant.angle).toBeCloseTo(-config.turnRate, 6);
  });

  it('stepAnt_searchingAntFarFromNest_ignoresRememberedHome', () => {
    const ant = antFacingEast({ nestOffsetY: -FAR_FROM_NEST });

    stepAnt(ant, surroundings(), config);

    expect(ant.angle).toBe(0);
  });

  it('stepAnt_carryingWithHomeScent_followsScentOverRememberedHome', () => {
    const world = surroundings();
    const left = sensorPoint(-SENSOR_ANGLE);
    world.homeTrail.deposit(left.x, left.y, STRONG_SCENT);
    // Home is believed south-east, ahead of the ant: its home vector would turn it right.
    const ant = antFacingEast({
      carryingFood: true,
      nestOffsetX: -FAR_FROM_NEST,
      nestOffsetY: -FAR_FROM_NEST,
    });

    stepAnt(ant, world, config);

    expect(ant.angle).toBeCloseTo(-config.turnRate, 6);
  });

  it('stepAnt_carryingWithHomeScentButHeadingAwayFromHome_steersByRememberedHomeInstead', () => {
    // Home is believed south-west, behind the east-facing ant: scent would turn it left (north),
    // its home vector turns it right, toward home.
    const world = surroundings();
    const left = sensorPoint(-SENSOR_ANGLE);
    world.homeTrail.deposit(left.x, left.y, STRONG_SCENT);
    const ant = antFacingEast({
      carryingFood: true,
      nestOffsetX: FAR_FROM_NEST,
      nestOffsetY: -FAR_FROM_NEST,
    });

    stepAnt(ant, world, config);

    expect(ant.angle).toBeCloseTo(config.turnRate, 6);
  });

  it('stepAnt_headingAwayFromHomeButNearBelievedNest_followsHomeScent', () => {
    // Within HOME_SEARCH_RADIUS the home vector is no guide, so scent is trusted in any direction.
    const world = surroundings();
    const left = sensorPoint(-SENSOR_ANGLE);
    world.homeTrail.deposit(left.x, left.y, STRONG_SCENT);
    const ant = antFacingEast({ carryingFood: true, nestOffsetX: HOME_SEARCH_RADIUS / 2 });

    stepAnt(ant, world, config);

    expect(ant.angle).toBeCloseTo(-config.turnRate, 6);
  });

  it('stepAnt_carryingExactlyAtSearchRadius_keepsHeadingToSearch', () => {
    const ant = antFacingEast({ carryingFood: true, nestOffsetY: -HOME_SEARCH_RADIUS });

    stepAnt(ant, surroundings(), config);

    expect(ant.angle).toBe(0);
  });

  it('stepAnt_noNavigationError_offsetGrowsByStepTaken', () => {
    const ant = antFacingEast({ nestOffsetX: 10 });

    stepAnt(ant, surroundings(), config);

    expect(ant.nestOffsetX).toBeCloseTo(10 + config.antSpeed, 6);
  });

  it('stepAnt_maxNavigationErrorDrawn_rotatesRememberedStepByThatError', () => {
    const error = 0.5;
    // random() = 1 would give +maxError; 0.75 gives +maxError/2.
    const world = surroundings({ random: () => 0.75 });
    const ant = antFacingEast();

    stepAnt(ant, world, { ...config, navigationError: error * 2 });

    expect(ant.nestOffsetX).toBeCloseTo(config.antSpeed * Math.cos(error), 6);
    expect(ant.nestOffsetY).toBeCloseTo(config.antSpeed * Math.sin(error), 6);
  });

  it('stepAnt_atNest_resetsRememberedPath', () => {
    const ant = antFacingEast({ nestOffsetX: FAR_FROM_NEST, nestOffsetY: FAR_FROM_NEST });

    stepAnt(ant, surroundings({ nest: NEST_AROUND_ANT }), config);

    expect({ x: ant.nestOffsetX, y: ant.nestOffsetY }).toEqual({ x: 0, y: 0 });
  });
});
