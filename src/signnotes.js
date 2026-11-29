/**
 * How each letter of the fingerspelling alphabet is held.
 *
 * The reference pictures are photographs, so this file carries only what the UI
 * narrates: one state per finger, whether the letter needs movement, and which
 * letters share a shape. Keeping it as data means the detail panel, the quiz and
 * the library all describe a letter the same way.
 */

export const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
export const DIGITS = "0123456789".split("");
export const FINGER_KEYS = ["thumb", "index", "middle", "ring", "pinky"];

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

// The digits, described the same way. Four of them are the alphabet's own
// handshapes — 0 is O, 2 is V, 4 is B, 9 is F — so the detail panel points that
// out instead of pretending they are new shapes.
const NUMBER_STATES = {
  0: "curved toThumb toThumb toThumb toThumb",
  1: "between straight curled curled curled",
  2: "across straight straight curled curled",
  3: "out straight straight curled curled",
  4: "across straight straight straight straight",
  5: "out straight straight straight straight",
  6: "curved straight straight straight toThumb",
  7: "curved straight straight toThumb straight",
  8: "curved straight toThumb straight straight",
  9: "curved toThumb straight straight straight",
};

const NUMBER_TWIN = { 0: "O", 2: "V", 4: "B", 9: "F" };

export const isDigit = (label) => DIGITS.includes(String(label));

/** The one studio photo for a letter or digit; unknown input falls back to A. */
export function photoFor(label) {
  const key = String(label ?? "");
  if (isDigit(key)) {
    // v=1: the digits are one cut-out set, so they version on their own.
    return `assets/numbers/web/${key}.webp?v=2`;
  }
  const l = LETTERS.includes(key) ? key : "A";
  // v=2: the photographs became transparent cut-outs, so every cache must
  // refetch them or a returning visitor keeps the white-background copies.
  return `assets/letters/web/${l}.webp?v=2`;
}

/** Everything the UI needs to narrate a letter or a digit. */
export function describe(label) {
  const key = String(label ?? "");
  if (isDigit(key)) {
    const states = NUMBER_STATES[key].split(" ");
    return {
      letter: key,
      digit: true,
      fingers: FINGER_KEYS.map((name, i) => ({ key: name, state: states[i] })),
      motion: false,
      sameAs: [],
      twin: NUMBER_TWIN[key] || null,
    };
  }
  const upper = key.toUpperCase();
  const states = (STATES[upper] || STATES.A).split(" ");
  return {
    letter: upper,
    digit: false,
    fingers: FINGER_KEYS.map((name, i) => ({ key: name, state: states[i] })),
    motion: MOVES.has(upper),
    sameAs: TWINS[upper] || [],
    twin: null,
  };
}
