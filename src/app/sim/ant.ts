import { WallSide } from './wall-side';

export interface Ant {
  x: number;
  y: number;
  /** Heading in radians; 0 points along +x. */
  angle: number;
  carryingFood: boolean;
  /** True until the colony lets this ant out; an ant inside the nest doesn't move or sense. */
  inNest: boolean;
  /**
   * The trail's age: steps since the ant last touched the nest or a food source, not counting
   * the free detour steps in detourSteps. Drives trail strength.
   */
  stepsSinceTarget: number;
  /**
   * The ant's believed offset from the nest (path integration): nest → ant. Built up from its
   * own movement with some error and reset to zero at the nest. Home lies at minus this offset.
   */
  nestOffsetX: number;
  nestOffsetY: number;
  /**
   * Its wall-following side for this trip: chosen when a wall first blocks its way home, kept
   * until it reaches food or the nest (so it doesn't turn back at a wall's end), then reset.
   */
  wallSide: WallSide;
  /**
   * While following a wall: how far home it believed it was when it hit the wall. It leaves the wall
   * only once the way home is clear and it is closer than this. NOT_FOLLOWING_WALL (0) otherwise.
   * Following implies a non-zero wallSide; the side outlives the following, for the whole trip.
   */
  wallHitDistance: number;
  /**
   * Steps this trip spent walking along a wall that didn't age the trail; capped at trailMemory,
   * after which wall steps age it as usual. Reset at food or the nest.
   */
  detourSteps: number;
}
