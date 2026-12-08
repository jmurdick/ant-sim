/** The part of a DOMRect needed to map pointer positions. */
export type ElementBox = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;

/**
 * Maps a pointer position (client pixels) to world coordinates, given the canvas element's box.
 * The canvas is CSS-scaled with the world's aspect ratio, so the mapping is a plain scale.
 * Returns null when the point is outside the canvas or the box has no size.
 */
export function toWorldPoint(
  pointer: { readonly clientX: number; readonly clientY: number },
  box: ElementBox,
  world: { readonly width: number; readonly height: number },
): { x: number; y: number } | null {
  if (!(box.width > 0) || !(box.height > 0)) return null;
  const x = ((pointer.clientX - box.left) / box.width) * world.width;
  const y = ((pointer.clientY - box.top) / box.height) * world.height;
  if (x < 0 || y < 0 || x > world.width || y > world.height) return null;
  return { x, y };
}
