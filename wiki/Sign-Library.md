# Sign library

The **Signs** tab is the non-camera path into the same content the recogniser uses: every letter and
every number, one photograph each, plus a description written in words rather than jargon.

Each entry has three parts:

1. **A photograph.** A transparent WebP cut-out, ~21 KB for letters and ~28 KB for numbers, so the
   hand keeps its real colour in both light and dark themes instead of turning into a negative.
2. **A handshape description.** Per finger, in plain language — what the index, middle, ring and pinky
   do, and where the thumb sits.
3. **A note.** Where a letter is ambiguous, the note says so. `M`/`N`/`T` is the classic trio.

## Letters

| Letter | Handshape |
| --- | --- |
| A | Fist, thumb resting alongside the index finger |
| B | Flat hand, fingers together, thumb folded across the palm |
| C | Hand curved into a C, thumb and fingers forming the opening |
| D | Index up, remaining fingers curled to meet the thumb |
| E | Fingers curled tight, thumb pressed across them |
| F | Thumb and index form a circle, other three fingers up |
| G | Index points sideways, thumb parallel to it |
| H | Index and middle sideways together, thumb tucked |
| I | Pinky up, rest closed |
| J | Pinky up, then trace a J through the air (motion) |
| K | Index and middle up in a V, thumb between them |
| L | Index up and thumb out, forming an L |
| M | Thumb tucked under index, middle and ring |
| N | Thumb tucked under index and middle |
| O | Fingers and thumb curved to form an O |
| P | Like K, angled downward |
| Q | Like G, angled downward |
| R | Index and middle up and crossed |
| S | Fist with the thumb wrapped across the front |
| T | Thumb tucked between index and middle |
| U | Index and middle up, held together |
| V | Index and middle up, spread apart |
| W | Index, middle and ring up, spread |
| X | Index bent into a hook |
| Y | Thumb and pinky out, other fingers closed |
| Z | Index traces a Z through the air (motion) |

`J` and `Z` are motion letters. The library teaches a static approximation and describes the motion;
the recogniser reports them as `I` and `F`-family shapes, which is why they are the two letters most
likely to be mis-read.

## Numbers 0–9

| Digit | Handshape | Relationship to the alphabet |
| --- | --- | --- |
| 0 | Fingers curved into an O | Same handshape as **O** |
| 1 | Index up | Unique |
| 2 | Index and middle up, apart | Same handshape as **V** |
| 3 | Thumb, index, middle up | Unique |
| 4 | Four fingers up, thumb across | Same handshape as **B** |
| 5 | All five spread | Unique |
| 6 | Pinky touches thumb | Unique |
| 7 | Ring finger touches thumb | Unique |
| 8 | Middle finger touches thumb | Unique |
| 9 | Index touches thumb | Same handshape as **F** |

Four of the ten digits share a handshape with a letter, so those four use the letter photograph and
say so in the entry ("Same handshape as the letter O") rather than pretending otherwise. `1`, `3`,
`5`, `6`, `7` and `8` were drawn specifically for this set.

Digits are **not** a recognition target. The live camera reads letters only — see
[How recognition works](How-Recognition-Works#where-the-numbers-fit) for why.

## About the photographs

The photographs are AI-generated studio renders made for this project. No real person was
photographed, and the same hand is not identical across all 26 frames. They are reference material,
not a substitute for a Deaf signer's demonstration — handshape lives in three dimensions and a still
image flattens exactly the cues that matter most.
