/**
 * Landmark normalisation.
 *
 * MediaPipe returns 21 points per hand in image space (x, y in 0..1, z relative).
 * Everything downstream needs a description that does not care where the hand is
 * or how far it is from the lens, so distances are expressed in palm widths.
 */

export const WRIST = 0;
export const MIDDLE_MCP = 9;
export const PALM_MCPS = [5, 9, 13, 17];

export function d2(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Palm size in normalised image units: wrist to middle knuckle.
 * Used as the scale reference so distance from the camera drops out.
 */
export function palmSize(lm) {
  return Math.max(1e-5, d2(lm[WRIST], lm[MIDDLE_MCP]));
}

/** Centre of the palm, in image space — used for overlays and hold rings. */
export function palmCentre(lm) {
  let x = 0;
  let y = 0;
  for (const i of PALM_MCPS) {
    x += lm[i].x;
    y += lm[i].y;
  }
  return { x: x / PALM_MCPS.length, y: y / PALM_MCPS.length };
}
