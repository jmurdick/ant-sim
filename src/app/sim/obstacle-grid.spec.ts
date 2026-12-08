import { ObstacleGrid } from './obstacle-grid';

const CELL = 4;
const SIZE = 40;
const grid = (): ObstacleGrid => new ObstacleGrid(SIZE, SIZE, CELL);
/** (20, 20) is a cell corner; the four cells around it have centres 2.83 away. */
const CORNER = { x: 20, y: 20 };
const FOUR_CELLS_AROUND_CORNER = [
  { col: 4, row: 4 },
  { col: 5, row: 4 },
  { col: 4, row: 5 },
  { col: 5, row: 5 },
];

describe('ObstacleGrid', () => {
  it('blockedCells_newGrid_isEmpty', () => {
    expect(grid().blockedCells()).toEqual([]);
  });

  it('paint_dot_blocksCellsWhoseCentreIsWithinRadius', () => {
    const g = grid();

    g.paint(CORNER, CORNER, 3);

    expect(g.blockedCells()).toEqual(FOUR_CELLS_AROUND_CORNER);
  });

  it('paint_segment_leavesNoGapsAlongTheLine', () => {
    const g = grid();

    g.paint({ x: 2, y: 2 }, { x: SIZE - 2, y: 2 }, 1);

    const topRow = Array.from({ length: g.cols }, (_, col) => g.isBlockedAt(col * CELL + 1, 1));
    expect(topRow.every(Boolean)).toBe(true);
  });

  it('paint_freshCells_returnsHowManyChanged', () => {
    expect(grid().paint(CORNER, CORNER, 3)).toBe(4);
  });

  it('paint_alreadyWalled_returnsZero', () => {
    const g = grid();
    g.paint(CORNER, CORNER, 3);

    expect(g.paint(CORNER, CORNER, 3)).toBe(0);
  });

  it('erase_overWall_clearsIt', () => {
    const g = grid();
    g.paint(CORNER, CORNER, 3);

    g.erase(CORNER, CORNER, 3);

    expect(g.blockedCells()).toEqual([]);
  });

  it('paint_canChangeRefuses_leavesThoseCells', () => {
    const g = grid();

    g.paint(CORNER, CORNER, 3, (centre) => centre.x > CORNER.x);

    expect(g.blockedCells()).toEqual([
      { col: 5, row: 4 },
      { col: 5, row: 5 },
    ]);
  });

  it('paint_brushHangingOverTheEdge_paintsTheCellsInside', () => {
    const g = grid();

    // Only cell (0, 0)'s centre, at (2, 2), is within 6 of (-2, -2).
    g.paint({ x: -2, y: -2 }, { x: -2, y: -2 }, 6);

    expect(g.blockedCells()).toEqual([{ col: 0, row: 0 }]);
  });

  it.each([
    ['NaN', { x: Number.NaN, y: 5 }],
    ['Infinity', { x: Number.POSITIVE_INFINITY, y: 5 }],
  ])('paint_%sCoordinate_paintsNothing', (_case, bad) => {
    const g = grid();

    expect(g.paint(bad, { x: 5, y: 5 }, 3)).toBe(0);
  });

  it('version_paint_goesUp', () => {
    const g = grid();
    const before = g.version;

    g.paint(CORNER, CORNER, 3);

    expect(g.version).toBeGreaterThan(before);
  });

  it('version_paintThatChangesNothing_staysTheSame', () => {
    const g = grid();
    g.paint(CORNER, CORNER, 3);
    const afterPaint = g.version;

    g.paint(CORNER, CORNER, 3);

    expect(g.version).toBe(afterPaint);
  });

  it('isBlockedAt_outsideTheWorld_isFalse', () => {
    const g = grid();
    g.paint({ x: 0, y: 0 }, { x: SIZE, y: SIZE }, SIZE);

    expect([g.isBlockedAt(-1, 5), g.isBlockedAt(5, SIZE + 1)]).toEqual([false, false]);
  });

  it('block_layoutCells_restoresTheValidOnes', () => {
    const g = grid();

    g.block([
      { col: 1, row: 2 },
      { col: 99, row: 0 },
      { col: 1.5, row: 3 },
    ]);

    expect(g.blockedCells()).toEqual([{ col: 1, row: 2 }]);
  });

  it('anyBlockedWithin_wallInsideRadius_isTrue', () => {
    const g = grid();
    g.block([{ col: 5, row: 5 }]);

    expect(g.anyBlockedWithin({ x: 14, y: 22 }, 10)).toBe(true);
  });

  it('anyBlockedWithin_wallOutsideRadius_isFalse', () => {
    const g = grid();
    g.block([{ col: 5, row: 5 }]);

    expect(g.anyBlockedWithin({ x: 6, y: 22 }, 10)).toBe(false);
  });

  it('hasLineOfSight_wallBetween_isFalse', () => {
    const g = grid();
    g.block([{ col: 5, row: 5 }]);

    expect(g.hasLineOfSight({ x: 2, y: 22 }, { x: 38, y: 22 })).toBe(false);
  });

  it('hasLineOfSight_wallOffTheLine_isTrue', () => {
    const g = grid();
    g.block([{ col: 5, row: 5 }]);

    expect(g.hasLineOfSight({ x: 2, y: 2 }, { x: 38, y: 2 })).toBe(true);
  });

  it('hasLineOfSight_diagonalThroughAWallCell_isFalse', () => {
    const g = grid();
    g.block([{ col: 5, row: 5 }]);

    // The diagonal passes (20, 22), inside the wall cell [20, 24) × [20, 24).
    expect(g.hasLineOfSight({ x: 14, y: 26 }, { x: 26, y: 18 })).toBe(false);
  });

  it('hasLineOfSight_nonFiniteEnd_isFalse', () => {
    expect(grid().hasLineOfSight({ x: 2, y: 2 }, { x: Number.POSITIVE_INFINITY, y: 2 })).toBe(
      false,
    );
  });
});
