import { Point } from './sim/point';
import { SimConfig } from './sim/sim-config';
import { World } from './sim/world';

/** What a canvas tool does to the world. Every method returns whether the world changed. */
export interface ToolHandler {
  /** The pointer went down at `at`. */
  down(world: World, config: SimConfig, at: Point): boolean;
  /** The pointer moved from `from` to `to` while held down. Tools without it ignore drags. */
  drag?(world: World, from: Point, to: Point): boolean;
}
