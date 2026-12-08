/** Upper bound for a single cell, so heavy traffic cannot grow values without limit. */
export const MAX_PHEROMONE = 100;
/** Values below this are cleared, so old trails fully disappear instead of lingering as faint traces. */
export const MIN_PHEROMONE = 1e-3;

/**
 * A scalar field of pheromone over the world, stored on a coarse grid.
 * World coordinates are mapped to cells by dividing by cellSize.
 */
export class PheromoneGrid {
  readonly cols: number;
  readonly rows: number;
  private values: Float32Array;
  private scratch: Float32Array;

  constructor(
    readonly worldWidth: number,
    readonly worldHeight: number,
    readonly cellSize: number,
  ) {
    if (cellSize <= 0) throw new RangeError('cellSize must be positive');
    this.cols = Math.max(1, Math.ceil(worldWidth / cellSize));
    this.rows = Math.max(1, Math.ceil(worldHeight / cellSize));
    this.values = new Float32Array(this.cols * this.rows);
    this.scratch = new Float32Array(this.cols * this.rows);
  }

  /** Read-only view for rendering. Index = row * cols + col. */
  get cells(): Readonly<Float32Array> {
    return this.values;
  }

  /** Pheromone at a world position; 0 outside the world. */
  sample(x: number, y: number): number {
    const index = this.indexAt(x, y);
    return index < 0 ? 0 : this.values[index];
  }

  deposit(x: number, y: number, amount: number): void {
    const index = this.indexAt(x, y);
    if (index < 0 || !(amount > 0)) return;
    this.values[index] = Math.min(MAX_PHEROMONE, this.values[index] + amount);
  }

  total(): number {
    let sum = 0;
    for (let i = 0; i < this.values.length; i++) sum += this.values[i];
    return sum;
  }

  /**
   * One step of decay and spreading. Diffusion blends each cell with the mean of its four
   * neighbours (edges reflect, so diffusion alone conserves the total); evaporation then
   * removes a fixed fraction, and cells that fall below MIN_PHEROMONE are cleared.
   *
   * `walls` (1 = wall, same cell layout as this grid) act like the world edge: nothing spreads
   * into or out of them, and a wall cell is always empty.
   */
  evaporateAndDiffuse(evaporation: number, diffusion: number, walls?: Readonly<Uint8Array>): void {
    if (walls && walls.length !== this.values.length) {
      throw new RangeError('walls must have one entry per pheromone cell');
    }
    const keep = 1 - clamp01(evaporation);
    const blend = clamp01(diffusion);
    const { cols, rows, values, scratch } = this;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const index = row * cols + col;
        if (walls?.[index]) {
          scratch[index] = 0;
          continue;
        }
        const here = values[index];
        const neighbourMean =
          (this.neighbour(index, row > 0, -cols, here, walls) +
            this.neighbour(index, row < rows - 1, cols, here, walls) +
            this.neighbour(index, col > 0, -1, here, walls) +
            this.neighbour(index, col < cols - 1, 1, here, walls)) /
          4;
        const next = (here + blend * (neighbourMean - here)) * keep;
        scratch[index] = next < MIN_PHEROMONE ? 0 : next;
      }
    }
    this.values = scratch;
    this.scratch = values;
  }

  /** The neighbour's value, or this cell's own value where the edge or a wall reflects it. */
  private neighbour(
    index: number,
    exists: boolean,
    offset: number,
    here: number,
    walls: Readonly<Uint8Array> | undefined,
  ): number {
    if (!exists || walls?.[index + offset]) return here;
    return this.values[index + offset];
  }

  private indexAt(x: number, y: number): number {
    const col = Math.floor(x / this.cellSize);
    const row = Math.floor(y / this.cellSize);
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return -1;
    return row * this.cols + col;
  }
}

/** Clamps to [0, 1]; non-finite input (NaN) becomes 0 so it cannot poison the grid. */
function clamp01(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}
