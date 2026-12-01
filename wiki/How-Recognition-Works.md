# How recognition works

```mermaid
flowchart LR
  A[Webcam frame] --> B[HandLandmarker<br/>21 points]
  B --> C[Palm-scaled geometry]
  C --> D[Per-letter rules]
  D --> E[7-frame majority vote]
  E --> F{Held 520 ms<br/>and 70% sure?}
  F -- yes --> G[Commit letter]
  F -- no --> E
  G --> H[speechSynthesis]
```

## 1. Track

`src/tracker.js` wraps MediaPipe's `HandLandmarker` running in WebAssembly from `vendor/mediapipe`.
It is created lazily — the model downloads when the camera starts, not on page load — and then
pre-warmed with a blank frame so the first real reading is not a stutter.

The landmarker is configured for two hands. When two are visible, the one with the larger palm wins,
so a hand in the background cannot hijack the reading.

## 2. Normalise

`src/normalize.js` divides every measurement by **palm width** (wrist → middle knuckle). That single
division removes the two things that vary most between users and setups — how far away the hand is,
and how wide the camera angle is — and leaves a set of numbers that mean the same thing on a laptop
in London and a phone in Delhi.

From the 21 points it derives:

- extension per finger (is the tip further from the wrist than the middle joint?)
- spread between adjacent fingertips
- curl angles per joint
- thumb tip position relative to the index and middle knuckles

## 3. Classify

`src/letters.js` uses those features in hand-written rules, one block per letter. Each rule produces
a score; the highest score is the label, and the runners-up are what the **seen** ladder displays.
That ladder is the honest part of the interface: when the classifier is torn between `M` and `N`,
you can see it rather than guessing why a letter did not appear.

Why geometry instead of a trained network:

| | Geometry | Trained model |
| --- | --- | --- |
| Size | a few KB of JS | megabytes of weights plus a runtime |
| Inspectable | yes — read the rule that fired | no |
| Offline | yes | usually yes, but heavier |
| Accuracy on ambiguous pairs | conservative, sometimes refuses | higher, but silently wrong |
| Needs training data | no | thousands of labelled frames |

The trade is deliberate. A refusal you can see is better than a confident wrong letter in someone
else's conversation.

## 4. Vote

A seven-frame window takes the majority label. A single bad frame — motion blur, a passing hand —
cannot type a letter.

## 5. Commit

`src/smoothing.js` holds the label until it has been stable for the hold time (520 ms by default).
The ring drawn around the hand is literally that timer, so the interface never asks you to trust a
progress bar you cannot see.

After a commit, the same label is locked out until the hand clearly changes. This is why repeated
letters need the hand to leave the frame or change shape between them.

## 6. Speak

`src/speech.js` wraps the browser's `speechSynthesis`. The caption is text in the DOM; the speak
button passes it through the tidy-words pass (`HELO` → `HELLO`) and hands it to the platform voice.
Voices come from the operating system, which is why the voice list differs between machines and can
be empty on a minimal Linux install.

## What is not happening

- No frames, landmarks or scores are sent anywhere. There is no fetch after first load.
- No recording. The video element is never buffered to disk.
- No microphone. The page asks for the camera only.
- No server. The whole pipeline is inside the tab.

## Where the numbers fit

The live recogniser reads **letters only**. Digits are a reference library and a quiz, because `2`,
`4`, `9` and `0` share handshapes with `V`, `B`, `F` and `O` — a single-camera classifier cannot tell
"letter" from "digit" without being told which mode it is in. See [Sign library](Sign-Library.md).
