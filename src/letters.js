/**
 * Built-in fingerspelling rules.
 *
 * This is deliberately not a learned model: it is a small set of geometric
 * predicates over the 21 landmarks. It runs before the user has taught anything,
 * and it is conservative — a low score means "not sure", not "guess anyway".
 *
 * Every measure below is scale-free (ratios, chords) or rotation-free, so it keeps
 * working as the hand moves across the frame.
 */

import { d2, palmSize, PALM_MCPS } from "./normalize.js?v=123";

const FINGERS = [
  [5, 6, 7, 8], // index
  [9, 10, 11, 12], // middle
  [13, 14, 15, 16], // ring
  [17, 18, 19, 20], // pinky
];

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const ramp = (v, a, b) => clamp((v - a) / (b - a), 0, 1);
const inv = (v) => 1 - v;
const mean = (xs) => xs.reduce((s, v) => s + v, 0) / xs.length;
const prod = (xs) => xs.reduce((s, v) => s * v, 1);

/** chord / arc-length ratio: 1 = perfectly straight finger, ~0.15 = closed fist. */
function straightness(lm, chain) {
  const [a, b, c, t] = chain;
  const chord = d2(lm[a], lm[t]);
  const arc = d2(lm[a], lm[b]) + d2(lm[b], lm[c]) + d2(lm[c], lm[t]);
  return arc > 1e-6 ? chord / arc : 0;
}

function angleBetween(lm, i, j, k, l) {
  const ax = lm[j].x - lm[i].x;
  const ay = lm[j].y - lm[i].y;
  const bx = lm[l].x - lm[k].x;
  const by = lm[l].y - lm[k].y;
  const na = Math.hypot(ax, ay) || 1e-6;
  const nb = Math.hypot(bx, by) || 1e-6;
  const cos = clamp((ax * bx + ay * by) / (na * nb), -1, 1);
  return (Math.acos(cos) * 180) / Math.PI;
}

/**
 * Turn raw landmarks into the handful of measurements the rules need.
 */
export function describe(lm) {
  const palm = palmSize(lm);
  const s = FINGERS.map((chain) => straightness(lm, chain));
  const thumbS = straightness(lm, [1, 2, 3, 4]);

  // Finger "spread" comes from tip separation, normalised by palm size.
  const tipGap = (a, b) => d2(lm[a], lm[b]) / palm;

  let cx = 0;
  let cy = 0;
  for (const i of PALM_MCPS) {
    cx += lm[i].x;
    cy += lm[i].y;
  }
  cx /= PALM_MCPS.length;
  cy /= PALM_MCPS.length;

  const palmAxisX = lm[9].x - lm[0].x;
  const palmAxisY = lm[9].y - lm[0].y;
  const indexAxisX = lm[8].x - lm[5].x;
  const indexAxisY = lm[8].y - lm[5].y;

  return {
    palm,
    s,
    thumbS,
    // soft extension / curl, 1 = fully extended or fully curled
    e: s.map((v) => ramp(v, 0.6, 0.88)),
    c: s.map((v) => inv(ramp(v, 0.42, 0.7))),
    thumbOut: ramp(thumbS, 0.58, 0.88),
    thumbIn: inv(ramp(thumbS, 0.55, 0.85)),
    thumbIndexTip: tipGap(4, 8),
    thumbMiddleTip: tipGap(4, 12),
    thumbIndexMcp: tipGap(4, 5),
    thumbMiddleMcp: tipGap(4, 9),
    thumbRingMcp: tipGap(4, 13),
    indexMiddleTip: tipGap(8, 12),
    indexRingTip: tipGap(8, 16),
    indexPinkyTip: tipGap(8, 20),
    middleRingTip: tipGap(12, 16),
    thumbPinkyTip: tipGap(4, 20),
    spreadIM: angleBetween(lm, 5, 8, 9, 12),
    // up/down in image space (y grows downward)
    thumbIndexAngle: angleBetween(lm, 2, 4, 5, 8),
    thumbToPalm: d2(lm[4], { x: cx, y: cy }) / palm,
    indexUp: clamp(-indexAxisY / (Math.hypot(indexAxisX, indexAxisY) || 1e-6), -1, 1),
    indexHoriz: clamp(Math.abs(indexAxisX) / (Math.hypot(indexAxisX, indexAxisY) || 1e-6), 0, 1),
    palmUp: clamp(-palmAxisY / (Math.hypot(palmAxisX, palmAxisY) || 1e-6), -1, 1),
    palmCentre: { x: cx, y: cy },
  };
}

/** Distance-to-target scored as 1 when well inside `good`, falling to 0 by `bad`. */
const near = (v, good, bad) => (v <= good ? 1 : inv(ramp(v, good, bad)));
const far = (v, bad, good) => ramp(v, bad, good);

/**
 * Each rule returns 0..1. Weights inside a rule sum to 1.
 */
const RULES = {
  A(d) {
    const fist = prod(d.c);
    // A keeps the thumb outside the fist, standing beside the index.
    const beside = ramp(d.thumbToPalm, 0.62, 0.95);
    return 0.5 * fist + 0.14 * mean(d.c) + 0.26 * beside + 0.1 * ramp(d.palmUp, 0.2, 0.8);
  },
  B(d) {
    const flat = prod(d.e);
    const together = inv(ramp(d.indexMiddleTip, 0.35, 0.6));
    const thumbAcross = near(d.thumbIndexMcp, 0.4, 0.95);
    return 0.55 * flat + 0.2 * together + 0.25 * thumbAcross;
  },
  C(d) {
    // all four partly curved, thumb open, a visible mouth between thumb and fingers
    const curved = mean(d.s.map((v) => ramp(v, 0.5, 0.72) * inv(ramp(v, 0.78, 0.96))));
    const mouth = ramp(d.thumbIndexTip, 0.5, 0.95) * inv(ramp(d.thumbIndexTip, 1.2, 1.7));
    return 0.5 * curved + 0.3 * d.thumbOut + 0.2 * mouth;
  },
  D(d) {
    const up = ramp(d.indexUp, 0.4, 0.85);
    const thumbIn = inv(ramp(d.thumbIndexAngle, 26, 60));
    return 0.32 * d.e[0] + 0.16 * up + 0.26 * mean(d.c.slice(1)) + 0.26 * thumbIn;
  },
  E(d) {
    const fist = prod(d.c);
    // E buries the thumb under the fingers: its tip sits inside the palm.
    const buried = inv(ramp(d.thumbToPalm, 0.35, 0.62));
    return 0.5 * fist + 0.34 * buried + 0.16 * mean(d.c);
  },
  F(d) {
    const ring = near(d.thumbIndexTip, 0.3, 0.6);
    const threeUp = d.e[1] * d.e[2] * d.e[3];
    return 0.35 * ring + 0.45 * threeUp + 0.2 * d.c[0];
  },
  G(d) {
    const side = ramp(d.indexHoriz, 0.55, 0.9);
    const thumbOut = ramp(d.thumbOut, 0.5, 0.8);
    return 0.3 * d.e[0] + 0.2 * side + 0.2 * thumbOut + 0.3 * mean(d.c.slice(1));
  },
  H(d) {
    const side = ramp(d.indexHoriz, 0.55, 0.9);
    return 0.28 * d.e[0] + 0.28 * d.e[1] + 0.24 * mean(d.c.slice(2)) + 0.2 * side;
  },
  I(d) {
    const others = d.c[0] * d.c[1] * d.c[2];
    return 0.46 * d.e[3] + 0.32 * others + 0.22 * inv(ramp(d.thumbIndexTip, 0.35, 0.7));
  },
  K(d) {
    const up = ramp(d.indexUp, 0.35, 0.8);
    const clear = ramp(d.thumbIndexTip, 0.55, 0.95);
    return 0.24 * d.e[0] + 0.22 * d.e[1] + 0.2 * mean(d.c.slice(2)) + 0.14 * d.thumbOut + 0.1 * up + 0.1 * clear;
  },
  L(d) {
    const wide = ramp(d.thumbIndexAngle, 38, 72);
    return 0.36 * d.e[0] + 0.26 * wide + 0.24 * mean(d.c.slice(1)) + 0.14 * d.thumbOut;
  },
  M(d) {
    const over = near(d.thumbRingMcp, 0.35, 0.75);
    return 0.5 * mean(d.c) + 0.3 * over + 0.2 * d.thumbIn;
  },
  N(d) {
    const over = near(d.thumbMiddleMcp, 0.3, 0.65);
    return 0.5 * mean(d.c) + 0.3 * over + 0.2 * d.thumbIn;
  },
  O(d) {
    const pinch = near(d.thumbIndexTip, 0.3, 0.6);
    // roundness peaks half-way between open and closed — a fist is not an O
    const round = mean(d.c.map((v) => 4 * v * (1 - v)));
    return 0.5 * pinch + 0.35 * round + 0.15 * inv(ramp(d.thumbMiddleTip, 0.4, 0.9));
  },
  P(d) {
    const down = ramp(-d.indexUp, 0.3, 0.75);
    return 0.26 * d.e[0] + 0.24 * d.e[1] + 0.24 * mean(d.c.slice(2)) + 0.16 * d.thumbOut + 0.1 * down;
  },
  Q(d) {
    const down = ramp(-d.indexUp, 0.3, 0.75);
    return 0.3 * d.e[0] + 0.25 * down + 0.2 * d.thumbOut + 0.25 * mean(d.c.slice(1));
  },
  R(d) {
    const crossed = near(d.indexMiddleTip, 0.16, 0.36);
    return 0.24 * d.e[0] + 0.24 * d.e[1] + 0.32 * crossed + 0.2 * mean(d.c.slice(2));
  },
  S(d) {
    const fist = prod(d.c);
    const thumbFront = near(d.thumbIndexMcp, 0.35, 0.8);
    return 0.55 * fist + 0.3 * thumbFront + 0.15 * d.thumbIn;
  },
  T(d) {
    const between = near(d.thumbIndexMcp, 0.25, 0.6);
    return 0.45 * prod(d.c) + 0.35 * between + 0.2 * d.thumbIn;
  },
  U(d) {
    const together = inv(ramp(d.indexMiddleTip, 0.34, 0.62));
    return 0.3 * d.e[0] + 0.3 * d.e[1] + 0.2 * mean(d.c.slice(2)) + 0.2 * together;
  },
  V(d) {
    const apart = ramp(d.indexMiddleTip, 0.6, 0.95);
    return 0.3 * d.e[0] + 0.3 * d.e[1] + 0.2 * mean(d.c.slice(2)) + 0.2 * apart;
  },
  W(d) {
    const apart = mean([ramp(d.indexMiddleTip, 0.4, 0.7), ramp(d.middleRingTip, 0.4, 0.7)]);
    return 0.26 * d.e[0] + 0.26 * d.e[1] + 0.26 * d.e[2] + 0.14 * d.c[3] + 0.08 * apart;
  },
  X(d) {
    const hooked = ramp(d.s[0], 0.35, 0.6) * inv(ramp(d.s[0], 0.72, 0.9));
    return 0.45 * hooked + 0.4 * mean(d.c.slice(1)) + 0.15 * d.thumbIn;
  },
  Y(d) {
    const others = d.c[0] * d.c[1] * d.c[2];
    return 0.44 * d.e[3] + 0.32 * others + 0.24 * ramp(d.thumbIndexTip, 0.4, 0.7);
  },
};

/** Gestures that are not letters. */
export const SPACE_GESTURE = "SPACE";

export const BUILT_IN_LETTERS = Object.keys(RULES);

export function classify(lm) {
  const d = describe(lm);

  // Open palm = word break. Five extended digits, thumb well clear of the hand.
  const openPalm =
    0.55 * prod(d.e) +
    0.25 * ramp(d.thumbIndexTip, 0.8, 1.2) +
    0.2 * ramp(d.thumbOut, 0.55, 0.85);

  const scores = [];
  for (const [letter, rule] of Object.entries(RULES)) {
    const v = rule(d);
    if (Number.isFinite(v)) scores.push({ label: letter, score: clamp(v, 0, 1) });
  }
  scores.sort((a, b) => b.score - a.score);

  const best = scores[0] || { label: "?", score: 0 };
  const second = scores[1] || { label: "?", score: 0 };
  // Confidence tracks agreement between rules, not just the top score: when the
  // shape matches one rule clearly it reads high, when two rules tie (M/N, U/V)
  // it deliberately drops under the commit gate.
  const margin = clamp((best.score - second.score) / 0.22, 0, 1);
  const confidence = clamp(best.score * (0.62 + 0.5 * margin), 0, 1);

  if (openPalm > 0.8 && prod(d.e) > 0.85) {
    return {
      label: SPACE_GESTURE,
      confidence: clamp(openPalm, 0, 1),
      candidates: [
        { label: SPACE_GESTURE, score: openPalm },
        ...scores.slice(0, 2),
      ],
      description: d,
    };
  }

  return {
    label: best.score > 0.42 ? best.label : "?",
    confidence,
    candidates: scores.slice(0, 3),
    description: d,
  };
}
