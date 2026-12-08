export interface Ant {
  x: number;
  y: number;
  /** Heading in radians; 0 points along +x. */
  angle: number;
  carryingFood: boolean;
  /** Steps since the ant last touched the nest or a food source; drives trail strength. */
  stepsSinceTarget: number;
}
