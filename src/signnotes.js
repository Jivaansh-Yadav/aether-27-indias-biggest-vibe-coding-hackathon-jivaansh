/**
 * How each letter of the fingerspelling alphabet is held.
 *
 * The reference pictures are photographs, so this file carries only what the UI
 * narrates: one state per finger, whether the letter needs movement, and which
 * letters share a shape. Keeping it as data means the detail panel, the quiz and
 * the library all describe a letter the same way.
 */

export const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
export const FINGER_KEYS = ["thumb", "index", "middle", "ring", "pinky"];
export const ANGLES = ["front", "tilt", "top"];

// thumb, index, middle, ring, pinky — the vocabulary the UI translates
const STATES = {
  A: "straight curled curled curled curled",
  B: "across straight straight straight straight",
  C: "curved curved curved curved curved",
  D: "curved straight toThumb toThumb toThumb",
  E: "curved bent bent bent bent",
  F: "curved toThumb straight straight straight",
  G: "straight straight curled curled curled",
  H: "straight straight straight curled curled",
  I: "across curled curled curled straight",
  J: "across curled curled curled straight",
  K: "curved straight straight curled curled",
  L: "out straight curled curled curled",
  M: "across across across across curled",
  N: "across across across curled curled",
  O: "curved toThumb toThumb toThumb toThumb",
  P: "curved straight straight curled curled",
  Q: "straight straight curled curled curled",
  R: "curved straight straight curled curled",
  S: "across curled curled curled curled",
  T: "between curled curled curled curled",
  U: "across straight straight curled curled",
  V: "across straight straight curled curled",
  W: "across straight straight straight curled",
  X: "curved curled curled curled curled",
  Y: "out curled curled curled straight",
  Z: "straight straight curled curled curled",
};

const MOVES = new Set(["J", "Z"]);
const TWINS = { I: ["J"], J: ["I"] };

/** Photo for a letter at a given angle; unknown input falls back to A / front. */
export function photoFor(letter, angle = "front") {
  const a = ANGLES.includes(angle) ? angle : "front";
  const l = LETTERS.includes(letter) ? letter : "A";
  return `assets/letters/web/${a}/${l}.webp`;
}

/** Everything the UI needs to narrate a letter. */
export function describe(letter) {
  const key = String(letter || "").toUpperCase();
  const states = (STATES[key] || STATES.A).split(" ");
  return {
    letter: key,
    fingers: FINGER_KEYS.map((name, i) => ({ key: name, state: states[i] })),
    motion: MOVES.has(key),
    sameAs: TWINS[key] || [],
  };
}
