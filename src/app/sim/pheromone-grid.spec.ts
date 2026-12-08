import { MAX_PHEROMONE, PheromoneGrid } from './pheromone-grid';

describe('PheromoneGrid', () => {
  const makeGrid = () => new PheromoneGrid(40, 40, 4);

  it('sample_afterDeposit_returnsDepositedAmountInThatCell', () => {
    const grid = makeGrid();

    grid.deposit(10, 10, 3);

    expect(grid.sample(11, 9)).toBe(3);
    expect(grid.sample(30, 30)).toBe(0);
  });

  it('sample_outsideWorld_returnsZero', () => {
    const grid = makeGrid();

    expect(grid.sample(-1, 5)).toBe(0);
    expect(grid.sample(5, 400)).toBe(0);
  });

  it('deposit_beyondCap_isClampedToMaximum', () => {
    const grid = makeGrid();

    grid.deposit(10, 10, MAX_PHEROMONE * 3);

    expect(grid.sample(10, 10)).toBe(MAX_PHEROMONE);
  });

  it('evaporateAndDiffuse_withEvaporationOnly_shrinksTotalByThatFraction', () => {
    const grid = makeGrid();
    grid.deposit(10, 10, 10);

    grid.evaporateAndDiffuse(0.1, 0);

    expect(grid.total()).toBeCloseTo(9, 5);
  });

  it('evaporateAndDiffuse_withDiffusionOnly_spreadsToNeighboursAndConservesTotal', () => {
    const grid = makeGrid();
    grid.deposit(0, 0, 10); // corner cell exercises the reflecting edges
    grid.deposit(20, 20, 10);

    grid.evaporateAndDiffuse(0, 0.4);

    expect(grid.total()).toBeCloseTo(20, 4);
    expect(grid.sample(24, 20)).toBeGreaterThan(0);
    expect(grid.sample(20, 20)).toBeLessThan(10);
  });
});

describe('PheromoneGrid floor', () => {
  it('evaporateAndDiffuse_valueDecaysBelowFloor_becomesExactlyZero', () => {
    const grid = new PheromoneGrid(8, 8, 4);
    grid.deposit(0, 0, 0.0015);

    grid.evaporateAndDiffuse(0.5, 0);

    expect(grid.total()).toBe(0);
  });
});
