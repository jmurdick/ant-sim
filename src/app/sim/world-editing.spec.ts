import { seededRandom } from './random';
import { DEFAULT_CONFIG, SimConfig } from './sim-config';
import { FOOD_RADIUS, MAX_FOOD_SOURCES, NEST_RADIUS, World } from './world';

const config = (overrides: Partial<SimConfig> = {}): SimConfig => ({
  ...DEFAULT_CONFIG,
  ...overrides,
});
const EMPTY = config({ foodSourceCount: 0 });
const PILE_SIZE = 75;
/** A spot clear of the centred nest. */
const OPEN_GROUND = { x: 200, y: 150 };

function emptyWorld(seed = 1): World {
  return new World(EMPTY, seededRandom(seed));
}

describe('World editing', () => {
  it('addFood_openGround_addsFullPileThere', () => {
    const world = emptyWorld();

    world.addFood(OPEN_GROUND.x, OPEN_GROUND.y, PILE_SIZE);

    expect(world.foodSources).toMatchObject([{ ...OPEN_GROUND, amount: PILE_SIZE }]);
  });

  it('addFood_overlappingNest_isRejected', () => {
    const world = emptyWorld();

    world.addFood(world.nest.x + NEST_RADIUS, world.nest.y, PILE_SIZE);

    expect(world.foodSources).toHaveLength(0);
  });

  it.each([
    [-5, 100],
    [965, 100],
    [100, -5],
    [100, 645],
  ])('addFood_outsideWorldAt%i_%i_isRejected', (x, y) => {
    const world = emptyWorld();

    expect(world.addFood(x, y, PILE_SIZE)).toBe(false);
  });

  it('addFood_atPileCap_isRejected', () => {
    const world = new World(config({ foodSourceCount: MAX_FOOD_SOURCES }), seededRandom(1));

    expect(world.addFood(OPEN_GROUND.x, OPEN_GROUND.y, PILE_SIZE)).toBe(false);
  });

  it('removeFoodAt_nearPileEdge_removesThatPile', () => {
    const world = emptyWorld();
    world.addFood(OPEN_GROUND.x, OPEN_GROUND.y, PILE_SIZE);

    world.removeFoodAt(OPEN_GROUND.x + FOOD_RADIUS, OPEN_GROUND.y);

    expect(world.foodSources).toHaveLength(0);
  });

  it('removeFoodAt_emptyGround_changesNothing', () => {
    const world = emptyWorld();
    world.addFood(OPEN_GROUND.x, OPEN_GROUND.y, PILE_SIZE);

    world.removeFoodAt(700, 500);

    expect(world.foodSources).toHaveLength(1);
  });

  it('moveNest_insideWorld_movesNestThere', () => {
    const world = emptyWorld();

    world.moveNest(300, 200);

    expect({ x: world.nest.x, y: world.nest.y }).toEqual({ x: 300, y: 200 });
  });

  it('moveNest_onWorldEdge_keepsWholeNestInside', () => {
    const world = emptyWorld();

    world.moveNest(0, world.height);

    expect({ x: world.nest.x, y: world.nest.y }).toEqual({
      x: NEST_RADIUS,
      y: world.height - NEST_RADIUS,
    });
  });

  it('moveNest_ontoFoodPile_isRejected', () => {
    const world = emptyWorld();
    world.addFood(OPEN_GROUND.x, OPEN_GROUND.y, PILE_SIZE);
    const before = { x: world.nest.x, y: world.nest.y };

    world.moveNest(OPEN_GROUND.x, OPEN_GROUND.y);

    expect({ x: world.nest.x, y: world.nest.y }).toEqual(before);
  });

  it('constructor_layoutWithPileOutsideWorld_dropsThatPile', () => {
    const layout = {
      nest: { x: 300, y: 200 },
      food: [
        { x: 700, y: 500 },
        { x: -50, y: 10 },
      ],
      walls: [],
    };

    const world = new World(EMPTY, seededRandom(3), layout);

    expect(world.layout().food).toEqual([{ x: 700, y: 500 }]);
  });

  it('constructor_withLayout_rebuildsPositionsWithPilesRefilled', () => {
    const edited = emptyWorld();
    edited.moveNest(300, 200);
    edited.addFood(700, 500, 10);
    edited.foodSources[0].amount = 3;

    const rebuilt = new World(config({ foodPerSource: 40 }), seededRandom(2), edited.layout());

    expect(rebuilt.layout()).toEqual(edited.layout());
    expect(rebuilt.foodSources[0].amount).toBe(40);
  });
});
