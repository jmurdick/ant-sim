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
   */
  evaporateAndDiffuse(evaporation: number, diffusion: number): void {
    const keep = 1 - clamp01(evaporation);
    const blend = clamp01(diffusion);
    const { cols, rows, values, scratch } = this;
    for (let row = 0; row < rows; row++) {
      const up = row > 0 ? row - 1 : row;
      const down = row < rows - 1 ? row + 1 : row;
      for (let col = 0; col < cols; col++) {
        const left = col > 0 ? col - 1 : col;
        const right = col < cols - 1 ? col + 1 : col;
        const here = values[row * cols + col];
        const neighbourMean =
          (values[up * cols + col] +
            values[down * cols + col] +
            values[row * cols + left] +
            values[row * cols + right]) /
          4;
        const next = (here + blend * (neighbourMean - here)) * keep;
        scratch[row * cols + col] = next < MIN_PHEROMONE ? 0 : next;
      }
    }
    this.values = scratch;
    this.scratch = values;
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
