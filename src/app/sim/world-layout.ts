import { Cell } from './cell';
import { Point } from './point';

/**
 * Where the nest, food piles and walls are, without any amounts; used to rebuild an edited
 * world.
 */
export interface WorldLayout {
  readonly nest: Point;
  readonly food: readonly Point[];
  /** Wall cells of the world's cell grid (PHEROMONE_CELL_SIZE units per cell). */
  readonly walls: readonly Cell[];
}
