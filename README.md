# hands that speak

**ASL fingerspelling, spoken aloud — entirely in the browser.** Hold a handshape in front of your
webcam, it becomes a letter, letters become a word, and the word is read out. No account, no upload,
no server.

[![Live app](https://img.shields.io/badge/live-app-4f46e5)](https://Jivaansh-Yadav.github.io/handsthatspeak/)
![No build step](https://img.shields.io/badge/build-none-10b981)
![Dependencies](https://img.shields.io/badge/runtime%20deps-0-10b981)
![License](https://img.shields.io/badge/license-MIT-blue)

![hands that speak — translating a fingerspelled word](docs/hero.png)

---

## What it is

A fingerspelling translator you can open in a tab. The webcam feed is read on-device by MediaPipe's
hand landmarker, a geometric classifier turns the 21 landmarks into an ASL letter, and a hold timer
decides when a letter is intentional rather than incidental. Committed letters build a caption that
you can hear through the browser's speech synthesis.

It is also a teaching tool: the full manual alphabet and the ten ASL numbers, each with a reference
photograph, a plain-language description of the handshape, and a two-direction quiz.

## What it is not

- **Not a sign language translator.** Grammar, facial expression, spatial reference and continuous
  signing are all absent. Fingerspelling is the narrowest possible slice of ASL.
- **Not a trained network.** Recognition is hand-written geometry, which makes it inspectable,
  tiny, and offline — but also conservative, and confused by letters that differ only by depth.
- **Not a substitute for a Deaf teacher.** If you deploy this anywhere public, have a Deaf signer
  test it and treat their feedback as the specification.

---

## Features

| | |
|---|---|
| **Live translate** | Webcam → letter → word, with a confidence ladder and a hold ring on the detected hand |
| **Sign library** | All 26 letters and the ten numbers 0–9, each with one studio photograph and a per-finger description |
| **Quiz** | Ten questions on letters or numbers, `sign → letter`, `letter → sign`, or mixed; score, streak, and a persisted best |
| **Caption** | Auto-speak, manual speak, space, backspace, clear, and a "tidy words" pass that turns `HELO` into `HELLO` |
| **Tuning** | Hold time, certainty gate, voice, rate — with defaults that suit most hands |
| **Eight languages** | English, German, Spanish, French, Japanese, Korean, Portuguese, Chinese |
| **Light & dark** | Follows the system theme on a first visit, then remembers the choice you make with the toggle beside the language picker |
| **On-device** | No network calls after the first load; nothing about your hands leaves the tab |

### Screens

| Sign library — letters | Sign library — numbers |
| --- | --- |
| ![The sign library, showing the letter W](docs/library.png) | ![The sign library showing the number 7](docs/numbers.png) |

The quiz draws from whichever set you pick, and switches its wording with it.

![The quiz after a wrong answer](docs/quiz.png)

Same sheet after dark: the photographs are transparent cut-outs, so the hands keep their real
colour instead of turning into negatives.

![The sign library in dark mode](docs/dark.png)

---

## How recognition works

```mermaid
flowchart LR
  A[Webcam frame] --> B[MediaPipe HandLandmarker<br/>21 points per hand]
  B --> C[Palm-scaled geometry<br/>distances & joint angles]
  C --> D[Per-letter shape rules]
  D --> E[7-frame majority vote]
  E --> F{Held for 520 ms<br/>and 65% sure?}
  F -- yes --> G[Commit letter to caption]
  F -- no --> E
  G --> H[speechSynthesis]
```

1. **Track.** `vendor/mediapipe` runs the HandLandmarker task locally through WebAssembly. Two hands
   are tracked; the largest palm wins, so a background hand cannot hijack the reading.
2. **Normalise.** Every measurement is divided by palm width (wrist → middle knuckle), which removes
   distance and camera scale from the problem. See [`src/normalize.js`](src/normalize.js).
3. **Classify.** [`src/letters.js`](src/letters.js) scores each of the 26 letters from finger
   extension, spread, curl and thumb placement. It returns the best label plus the runners-up shown
   in the ladder.
4. **Vote.** A seven-frame window takes the majority, so a single bad frame cannot type a letter.
5. **Commit.** The hold timer fires once a label has been stable for the configured time
   (`src/smoothing.js`). The ring around the hand is that timer, drawn by `src/overlay.js`.
6. **Speak.** The caption is passed to the browser's own `speechSynthesis`, with the voice and rate
   you pick. Nothing is recorded and nothing is uploaded.

The tuning sliders map directly onto steps 4–6: a longer hold means fewer accidental letters, a
lower certainty gate means fewer rejected ones.

---

## Layout

```
index.html            one page, four views: translate, signs, quiz, about
app.js                state, camera lifecycle, view routing, quiz, i18n wiring
styles.css            design tokens + layout, single stylesheet, no framework
i18n.js               tiny dictionary loader (nested JSON, {{placeholders}})
locales/*.json        177 keys × 8 languages, kept in parity
src/
  tracker.js          MediaPipe HandLandmarker wrapper (lazy, pre-warmed)
  normalize.js        palm-scaled landmark helpers
  letters.js          the geometric letter classifier
  smoothing.js        commit timer, vote window, "tidy words" heuristic
  signnotes.js        photo lookup + per-finger descriptions for letters and numbers
  overlay.js          canvas overlay: landmarks, hold ring, glow
  speech.js           speechSynthesis wrapper with voice selection
assets/letters/web/   26 WebP photographs with alpha, one per letter (~21 KB each)
assets/numbers/web/   10 WebP photographs with alpha, one per digit (~28 KB each)
models/               hand_landmarker.task (7.5 MB)
vendor/mediapipe/     the WASM runtime, vendored so the app can be fully offline
```

No bundler, no packages, no build step. ES modules and a static file server are the whole toolchain.

---

## Run it locally

```bash
git clone https://github.com/Jivaansh-Yadav/handsthatspeak.git
cd handsthatspeak
python3 -m http.server 3000
# open http://localhost:3000
```

Camera access requires a secure context: `localhost` counts, a LAN IP does not. To test from a phone,
tunnel it over HTTPS or serve it from any static host.

The camera is the only input — there is no recorded-clip or animated-hand fallback, so what the
recogniser sees is always a real hand. On a machine without a webcam the stage says so and stops there.

## Deploy

The repository is the site. Any static host works; GitHub Pages needs nothing beyond a `.nojekyll`
file (already present) and *Settings → Pages → Deploy from branch → main / (root)*.

All URLs are relative and resolved through `import.meta.url`, so the same build also works from a
subdirectory (`/handsthatspeak/`) — which is exactly what a project Pages site is.

---

## Browser support

| | |
|---|---|
| Chrome / Edge | Full support, WebAssembly SIMD used when available |
| Safari 16+ | Full support on desktop and iOS; the camera prompt needs a user gesture, which the Start button provides |
| Firefox | Works; speech voices depend on the OS |
| WebGL / GPU | Not required — the overlay is 2D canvas |

If a voice list is empty, the system has no installed TTS voices; the caption still works.

---

## Privacy

- The model, the WASM runtime and every image are served from this site.
- Frames are drawn to a canvas in this tab and never leave it. There is no fetch of video, landmarks
  or audio, and no analytics.
- Nothing is persisted except local preferences (tuning, language, light/dark) in `localStorage`.

## Accessibility

Tabs are real buttons with `aria-selected`; the sheet traps nothing and closes on `Escape`; the
caption is a live region; every control has a visible focus ring; the theme toggle is a real button
with `aria-pressed`; motion respects `prefers-reduced-motion`. Recognition is a visual mode — the
sign library and quiz are the non-camera path into the same content.

---

## Notes on the letters

The 26 handshapes come from the ASL manual alphabet as used in North America. Some letters share a
silhouette from a single camera (M/N/T, U/V/R) and are the usual source of misses; the ladder under
"seen" shows when the classifier is torn. Letters that move (J, Z) are taught with a static
approximation and described as motion in the library.

The photographs are AI-generated studio renders made for this project — no real person was
photographed, and the same hand is not the same across all 26 frames.

## Notes on the numbers

The number library is a reference and a quiz, not a recognition target: the live camera reads letters
only. That is deliberate — `2`, `4` and `9` are the same handshape as `V`, `B` and `F`, so the
classifier has no way to tell "finger-spelling four" from "the letter B", and `0` is `O`.

So four of the ten digits are the letter photographs they share a handshape with, and the library
says so in words ("Same handshape as the letter O") rather than pretending otherwise. `1`, `3`, `5`,
`6`, `7` and `8` have handshapes of their own and were drawn for this set.

## Credits

- [MediaPipe Tasks Vision](https://developers.google.com/mediapipe) — hand landmarker and WASM
  runtime, Apache-2.0.
- Type set in system UI fonts; no webfonts are downloaded.
- Built as an Eazo App, then published as a plain static site.

## License

MIT — see [LICENSE](LICENSE).
