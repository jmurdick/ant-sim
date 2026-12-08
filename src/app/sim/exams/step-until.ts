import { SimConfig } from '../sim-config';
import { World } from '../world';

/** Steps the world until `done` holds or `maxSteps` have run, whichever comes first. */
export function stepUntil(
  world: World,
  cfg: SimConfig,
  done: () => boolean,
  maxSteps: number,
): void {
  for (let i = 0; i < maxSteps && !done(); i++) world.step(cfg);
}
