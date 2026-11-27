/**
 * A parametric hand rig.
 *
 * Two jobs:
 *  1. Give the app a camera-free demo path that still runs the real recogniser
 *     (normalise → classify → smooth → caption), instead of faking the output.
 *  2. Act as a fixed, repeatable input for testing the shape rules.
 *
 * Angles are degrees, counter-clockwise from +x, +y up in hand space. A curl of
 * 1 folds a finger back onto the palm, which is what a fist actually projects.
 */

const BASE = {
  wrist: [0, 0],
  thumbCmc: [0.14, 0.14],
  thumbMcp: [0.27, 0.21],
  indexMcp: [0.21, 0.46],
  middleMcp: [0.06, 0.5],
  ringMcp: [-0.09, 0.47],
  pinkyMcp: [-0.21, 0.4],
};

const LEN = {
  index: [0.22, 0.13, 0.095],
  middle: [0.24, 0.15, 0.1],
  ring: [0.22, 0.14, 0.095],
  pinky: [0.17, 0.11, 0.08],
  thumb: [0.15, 0.12, 0.1],
};

const RAD = Math.PI / 180;

/** curl 0..1 → [mcp, pip, dip] joint angles. */
function joints(c) {
  return [104 * c, 112 * c, 62 * c];
}

function buildChain(base, lengths, bends, baseAngleDeg, spreadDeg) {
  const pts = [base];
  let x = base[0];
  let y = base[1];
  let cum = 0;

  for (let i = 0; i < lengths.length; i++) {
    cum += bends[i] || 0;
    const angle = (baseAngleDeg + spreadDeg - cum) * RAD;
    // Mild foreshortening only: a folding finger must shorten its chord, not its
    // arc — that ratio is exactly the signal the rules look for.
    const shrink = 0.8 + 0.2 * Math.max(0, Math.cos(cum * RAD));
    x += Math.cos(angle) * lengths[i] * shrink;
    y += Math.sin(angle) * lengths[i] * shrink;
    pts.push([x, y]);
  }
  return pts;
}

/**
 * Pose definition
 *   curls:  [index, middle, ring, pinky] each 0 (straight) .. 1 (folded)
 *   spread: [index, middle, ring, pinky] abduction, degrees
 *   thumb:  [bend1, bend2, baseAngle]  (baseAngle 20 = out, 150 = across palm)
 *   rotate: whole-hand rotation, 90 = fingertips up
 */
export const POSES = {
  A: { curls: [1, 1, 1, 1], thumb: [26, 18, 84], rotate: 90 },
  B: { curls: [0, 0, 0, 0], thumb: [30, 22, 148], rotate: 90 },
  C: { curls: [0.55, 0.58, 0.58, 0.55], thumb: [24, 20, 120], rotate: 90 },
  D: { curls: [0, 1, 1, 1], thumb: [34, 26, 112], rotate: 90 },
  E: { curls: [1, 1, 1, 1], thumb: [44, 30, 126], rotate: 90 },
  F: { curls: [1, 0, 0, 0], thumb: [40, 30, 108], rotate: 90 },
  H: { curls: [0, 0, 1, 1], spread: [-2, 2], thumb: [34, 24, 108], rotate: 4 },
  I: { curls: [1, 1, 1, 0], thumb: [30, 22, 112], rotate: 90 },
  L: { curls: [0, 1, 1, 1], thumb: [4, 2, 34], rotate: 90 },
  O: { curls: [0.72, 0.7, 0.72, 0.7], thumb: [30, 26, 116], rotate: 90 },
  S: { curls: [1, 1, 1, 1], thumb: [34, 24, 132], rotate: 90 },
  U: { curls: [0, 0, 1, 1], spread: [-2, 2], thumb: [30, 24, 152], rotate: 90 },
  V: { curls: [0, 0, 1, 1], spread: [-14, 14], thumb: [30, 24, 152], rotate: 90 },
  W: { curls: [0, 0, 0, 1], spread: [-16, 0, 16], thumb: [30, 24, 152], rotate: 90 },
  Y: { curls: [1, 1, 1, 0], thumb: [4, 2, 26], rotate: 90 },
  OPEN: { curls: [0, 0, 0, 0], spread: [-10, -4, 3, 11], thumb: [2, 2, 38], rotate: 90 },
};

function assemble(pose) {
  // buildChain already works in a "fingers up" frame, so rotate relative to 90.
  const rot = ((pose.rotate ?? 90) - 90) * RAD;
  const spread = pose.spread || [0, 0, 0, 0];
  const points = [];

  const push = (p) => {
    const x = p[0] * Math.cos(rot) - p[1] * Math.sin(rot);
    const y = p[0] * Math.sin(rot) + p[1] * Math.cos(rot);
    points.push([x, y]);
  };

  push(BASE.wrist);

  const thumbChain = buildChain(
    BASE.thumbMcp,
    LEN.thumb,
    [pose.thumb[0], pose.thumb[1], pose.thumb[1] * 0.5],
    pose.thumb[2],
    0,
  );
  push(BASE.thumbCmc);
  thumbChain.slice(0, 3).forEach(push);

  const fingers = [
    ["index", BASE.indexMcp, spread[0]],
    ["middle", BASE.middleMcp, spread[1]],
    ["ring", BASE.ringMcp, spread[2]],
    ["pinky", BASE.pinkyMcp, spread[3]],
  ];

  for (let i = 0; i < fingers.length; i++) {
    const [name, base, sp] = fingers[i];
    const chain = buildChain(base, LEN[name], joints(pose.curls[i]), 90, sp);
    chain.forEach(push);
  }

  return points;
}

/** Build 21 landmarks in normalised image coordinates (x, y in 0..1, y down). */
export function poseLandmarks(name, { scale = 0.42, cx = 0.5, cy = 0.58, wobble = 0 } = {}) {
  const pose = POSES[name] || POSES.B;
  const raw = assemble(pose);
  return raw.map(([x, y]) => ({
    x: cx + x * scale + Math.sin(wobble) * 0.004,
    y: cy - y * scale + Math.cos(wobble * 0.8) * 0.004,
    z: 0,
  }));
}

/** Landmark pairs used by the overlay. */
export const HAND_EDGES = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];
