import { Cell } from './cell';
import { Point } from './point';

/** Line-of-sight checks are for short sight lines; longer ones are refused rather than looped. */
const MAX_SIGHT_SAMPLES = 1000;

/**
 * Which cells of the world are walls. Uses the same cell size as the pheromone grids, so cell i
 * here is cell i there.
 */
export class ObstacleGrid {
  readonly cols: number;
  readonly rows: number;
  private readonly cells: Uint8Array;
  private changes = 0;

  constructor(
    readonly worldWidth: number,
    readonly worldHeight: number,
    readonly cellSize: number,
  ) {
    if (!(cellSize > 0)) throw new RangeError('cellSize must be positive');
    this.cols = Math.max(1, Math.ceil(worldWidth / cellSize));
    this.rows = Math.max(1, Math.ceil(worldHeight / cellSize));
    this.cells = new Uint8Array(this.cols * this.rows);
  }

  /** 1 where there is a wall. Index = row * cols + col. */
  get blocked(): Readonly<Uint8Array> {
    return this.cells;
  }

  /** Goes up whenever a cell changes, so a renderer can redraw only then. */
  get version(): number {
    return this.changes;
  }

  /** Whether (x, y) is inside a wall. Outside the world is not a wall (the edges are). */
  isBlockedAt(x: number, y: number): boolean {
    const col = Math.floor(x / this.cellSize);
    const row = Math.floor(y / this.cellSize);
    return this.inBounds(col, row) && this.cells[this.indexOf(col, row)] === 1;
  }

  /** Whether any wall cell has its centre within `radius` of `centre`. */
  anyBlockedWithin(centre: Point, radius: number): boolean {
    let found = false;
    this.forEachCellNear(centre, centre, radius, (index) => {
      found ||= this.cells[index] === 1;
    });
    return found;
  }

  /**
   * Walls every cell whose centre lies within `radius` of the segment from `from` to `to` (a dot
   * when they are equal), except where `canChange` refuses. Returns how many cells changed.
   */
  paint(from: Point, to: Point, radius: number, canChange?: (centre: Point) => boolean): number {
    return this.setLine(from, to, radius, 1, canChange);
  }

  /** Clears walls within `radius` of the segment. Returns how many cells changed. */
  erase(from: Point, to: Point, radius: number): number {
    return this.setLine(from, to, radius, 0);
  }

  /** Marks the given cells as walls; cells that aren't whole, in-range numbers are skipped. */
  block(cells: readonly Cell[]): void {
    let changed = 0;
    for (const { col, row } of cells) {
      if (!Number.isInteger(col) || !Number.isInteger(row) || !this.inBounds(col, row)) continue;
      const index = this.indexOf(col, row);
      if (this.cells[index] === 1) continue;
      this.cells[index] = 1;
      changed++;
    }
    if (changed > 0) this.changes++;
  }

  blockedCells(): Cell[] {
    const result: Cell[] = [];
    for (let i = 0; i < this.cells.length; i++) {
      if (this.cells[i] === 1) result.push({ col: i % this.cols, row: Math.floor(i / this.cols) });
    }
    return result;
  }

  /**
   * True when no wall lies on the straight line from `from` to `to` (sampled every half cell).
   * Non-finite or very long lines count as blocked.
   */
  hasLineOfSight(from: Point, to: Point): boolean {
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const samples = Math.ceil(length / (this.cellSize / 2));
    if (!Number.isFinite(samples) || samples > MAX_SIGHT_SAMPLES) return false;
    for (let i = 1; i <= samples; i++) {
      const t = i / samples;
      if (this.isBlockedAt(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t)) {
        return false;
      }
    }
    return true;
  }

  private setLine(
    from: Point,
    to: Point,
    radius: number,
    value: 0 | 1,
    canChange: (centre: Point) => boolean = () => true,
  ): number {
    let changed = 0;
    this.forEachCellNear(from, to, radius, (index, centre) => {
      if (this.cells[index] === value || !canChange(centre)) return;
      this.cells[index] = value;
      changed++;
    });
    if (changed > 0) this.changes++;
    return changed;
  }

  /**
   * Calls `visit` for each cell whose centre is within `radius` of the segment. Non-finite input
   * visits nothing; the scan never leaves the grid, so it is bounded by its size.
   */
  private forEachCellNear(
    from: Point,
    to: Point,
    radius: number,
    visit: (index: number, centre: Point) => void,
  ): void {
    if (![from.x, from.y, to.x, to.y, radius].every(Number.isFinite)) return;
    const cols = this.cellSpan(Math.min(from.x, to.x) - radius, Math.max(from.x, to.x) + radius);
    const rows = this.cellSpan(Math.min(from.y, to.y) - radius, Math.max(from.y, to.y) + radius);
    for (let row = Math.max(0, rows.first); row <= Math.min(this.rows - 1, rows.last); row++) {
      for (let col = Math.max(0, cols.first); col <= Math.min(this.cols - 1, cols.last); col++) {
        const centre = { x: (col + 0.5) * this.cellSize, y: (row + 0.5) * this.cellSize };
        if (distanceToSegment(centre, from, to) <= radius) visit(this.indexOf(col, row), centre);
      }
    }
  }

  private cellSpan(low: number, high: number): { first: number; last: number } {
    return { first: Math.floor(low / this.cellSize), last: Math.floor(high / this.cellSize) };
  }

  private inBounds(col: number, row: number): boolean {
    return col >= 0 && row >= 0 && col < this.cols && row < this.rows;
  }

  private indexOf(col: number, row: number): number {
    return row * this.cols + col;
  }
}

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  const t =
    lengthSquared === 0
      ? 0
      : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}
