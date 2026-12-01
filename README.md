# hands that speak

**ASL fingerspelling, spoken aloud — entirely in the browser.** Hold a handshape in front of your
webcam, it becomes a letter; letters become a word; the word is read out. No account, no upload, no
server, no build step.

[![Live app](https://img.shields.io/badge/live-app-4f46e5)](https://jivaansh-yadav.github.io/aether-27-indias-biggest-vibe-coding-hackathon-jivaansh/)
![No build step](https://img.shields.io/badge/build-none-10b981)
![Runtime deps](https://img.shields.io/badge/runtime%20deps-0-10b981)
![Offline](https://img.shields.io/badge/after%20first%20load-offline-0f766e)
![License](https://img.shields.io/badge/license-MIT-blue)

Built for **Aether '27 — India's Biggest Vibe Coding Hackathon** (HackIndia) by team **Quiet Signal**.

Long-form documentation — how recognition works, tuning, the sign library, privacy, troubleshooting —
lives in the [`wiki/`](wiki/Home.md) folder — twelve pages covering getting started, how recognition
works, the sign library, the quiz, tuning, privacy, accessibility and languages, troubleshooting,
contributing, the roadmap and the Aether '27 submission.

![hands that speak — translating a fingerspelled word](docs/hero.png)

---

## Contents

- [Try it](#try-it)
- [What it is](#what-it-is)
- [What it is not](#what-it-is-not)
- [Features](#features)
- [How recognition works](#how-recognition-works)
- [Tuning reference](#tuning-reference)
- [Project layout](#project-layout)
- [Run it locally](#run-it-locally)
- [Deploy](#deploy)
- [Browser support](#browser-support)
- [Privacy](#privacy)
- [Accessibility and languages](#accessibility-and-languages)
- [Known limits](#known-limits)
- [Notes on the letters](#notes-on-the-letters)
- [Notes on the numbers](#notes-on-the-numbers)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [Credits](#credits)
- [License](#license)

---

## Try it

Open **[jivaansh-yadav.github.io/aether-27-indias-biggest-vibe-coding-hackathon-jivaansh](https://jivaansh-yadav.github.io/aether-27-indias-biggest-vibe-coding-hackathon-jivaansh/)**, press
**Start camera**, allow the browser prompt, and hold a letter in view. Thirty seconds is enough:

1. Hold **A** (fist, thumb alongside) until the ring closes — an `A` appears in the caption.
2. Spell a short word: `H · I`.
3. Press **Speak**. The browser says the word back to you.

No account, no install, nothing to configure. A phone works as well as a laptop, provided the page is
served over HTTPS.

## What it is

A fingerspelling translator you can open in a tab. The webcam feed is read on-device by MediaPipe's
hand landmarker, a geometric classifier turns the 21 landmarks into an ASL letter, and a hold timer
decides when a letter is intentional rather than incidental. Committed letters build a caption that
you can hear through the browser's speech synthesis.

It is also a teaching tool: the full manual alphabet and the ten ASL numbers, each with a reference
photograph and a plain-language description of the handshape, plus a two-direction quiz.

## What it is not

- **Not a sign language translator.** Grammar, facial expression, spatial reference and continuous
  signing are all absent. Fingerspelling is the narrowest possible slice of ASL.
- **Not a trained network.** Recognition is hand-written geometry, which makes it inspectable, tiny
  and offline — but also conservative, and confused by letters that differ only by depth.
- **Not a substitute for a Deaf teacher.** If you deploy this anywhere public, have a Deaf signer test
  it and treat their feedback as the specification.

---

## Features

| | |
|---|---|
| **Live translate** | Webcam → letter → word, with a confidence ladder and a hold ring drawn on the detected hand |
| **Sign library** | All 26 letters and the ten numbers 0–9, each with one studio photograph and a per-finger description |
| **Quiz** | Ten questions on letters or numbers, `sign → letter`, `letter → sign`, or mixed; score, streak and a persisted best |
| **Caption** | Auto-speak, manual speak, space, backspace, clear, and a "tidy words" pass that turns `HELO` into `HELLO` |
| **Tuning** | Hold time, certainty gate, voice and rate — with defaults that suit most hands |
| **Eight languages** | English, German, Spanish, French, Japanese, Korean, Portuguese, Chinese |
| **Light and dark** | Follows the system theme on a first visit, then remembers the choice made with the toggle beside the language picker |
| **On-device** | No network calls after the first load; nothing about your hands leaves the tab |

### Screens

| Sign library — letters | Sign library — numbers |
| --- | --- |
| ![The sign library, showing the letter W](docs/library.png) | ![The sign library showing the number 7](docs/numbers.png) |

The quiz draws from whichever set you pick and switches its wording with it.

![The quiz after a wrong answer](docs/quiz.png)

Same sheet after dark: the photographs are transparent cut-outs, so the hands keep their real colour
instead of turning into negatives.

![The sign library in dark mode](docs/dark.png)

---

## How recognition works

```mermaid
flowchart LR
  A[Webcam frame] --> B[MediaPipe HandLandmarker<br/>21 points per hand]
  B --> C[Palm-scaled geometry<br/>distances and joint angles]
  C --> D[Per-letter shape rules]
  D --> E[7-frame majority vote]
  E --> F{Held for 520 ms<br/>and 70% sure?}
  F -- yes --> G[Commit letter to caption]
  F -- no --> E
  G --> H[speechSynthesis]
```

1. **Track.** `vendor/mediapipe` runs the HandLandmarker task locally in WebAssembly. Two hands are
   tracked; the largest palm wins, so a background hand cannot hijack the reading.
2. **Normalise.** Every measurement is divided by palm width (wrist → middle knuckle), which removes
   distance and camera scale from the problem. See [`src/normalize.js`](src/normalize.js).
3. **Classify.** [`src/letters.js`](src/letters.js) scores each of the 26 letters from finger
   extension, spread, curl and thumb placement. It returns the best label plus the runners-up shown
   in the ladder under "seen".
4. **Vote.** A seven-frame window takes the majority, so a single bad frame cannot type a letter.
5. **Commit.** The hold timer fires once a label has been stable for the configured time
   ([`src/smoothing.js`](src/smoothing.js)). The ring around the hand *is* that timer
   ([`src/overlay.js`](src/overlay.js)).
6. **Speak.** The caption is passed to the browser's own `speechSynthesis`, with the voice and rate
   you pick. Nothing is recorded and nothing is uploaded.

The tuning sliders map directly onto steps 4–6: a longer hold means fewer accidental letters, a lower
certainty gate means fewer rejected ones.

## Tuning reference

Everything lives under **More** on the translate view and is persisted in `localStorage`.

| Setting | Default | Range | What it changes |
| --- | --- | --- | --- |
| Hold time | 520 ms | 250–1400 ms | How long a shape must be stable before it types. Raise it for shaky hands. |
| Certainty gate | 0.70 | 0.40–0.95 | Minimum classifier score. Lower it if letters are being refused, raise it if `M`/`N`/`T` misfire. |
| Voice | system default | installed voices | Which TTS voice reads the caption. |
| Rate | 0.95 | 0.60–1.40 | Speech speed. |
| Tidy words | on | — | Cleans up spelled text before speaking (`HELO` → `HELLO`). |
| Auto-speak | off | — | Speaks each committed word as it completes. |

## Project layout

```
index.html            one page, four views: translate, signs, quiz, about
app.js                state, camera lifecycle, view routing, quiz, i18n wiring
styles.css            design tokens + layout, single stylesheet, no framework
i18n.js               tiny dictionary loader (nested JSON, {{placeholders}})
locales/*.json        177 keys × 8 languages, kept in parity
src/
  tracker.js          MediaPipe HandLandmarker wrapper (lazy, pre-warmed)
  normalize.js        palm-scaled landmark geometry
  letters.js          the geometric letter classifier
  smoothing.js        commit timer, vote window, "tidy words" heuristic
  signnotes.js        photo lookup + per-finger descriptions for letters and numbers
  overlay.js          canvas overlay: landmarks, hold ring, glow
  speech.js           speechSynthesis wrapper with voice selection
assets/letters/web/   26 WebP photographs with alpha, one per letter (~21 KB each)
assets/numbers/web/   10 WebP photographs with alpha, one per digit (~28 KB each)
models/               hand_landmarker.task (7.5 MB)
vendor/mediapipe/     the WASM runtime, vendored so the app can be fully offline
docs/                 the screenshots in this README
```

No bundler, no packages, no build step. ES modules and a static file server are the whole toolchain.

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

## Browser support

| | |
| --- | --- |
| Chrome / Edge | Full support, WebAssembly SIMD used when available |
| Safari 16+ | Full support on desktop and iOS; the camera prompt needs a user gesture, which the Start button provides |
| Firefox | Works; speech voices depend on the OS |
| WebGL / GPU | Not required — the overlay is a 2D canvas |

If a voice list is empty, the system has no installed TTS voices; the caption still works.

## Privacy

- The model, the WASM runtime and every image are served from this site.
- Frames are drawn to a canvas in this tab and never leave it. There is no analytics script, no font
  CDN, no telemetry and no error reporting.
- `localStorage` holds three things only: your settings, your quiz best, and the theme choice.
- The microphone is never opened. The only permission this page asks for is the camera.

## Accessibility and languages

- Every control is a real button or input with a visible focus ring; the sheet is dismissible with
  **Esc**; the language picker and theme toggle are keyboard operable.
- Motion is limited to short transforms; the hold ring is the only continuous animation and it
  carries meaning rather than decoration.
- The caption is live text, so it can be read with a screen reader and copied out.
- All 177 interface strings exist in eight languages (`en-US`, `de-DE`, `es-ES`, `fr-FR`, `ja-JP`,
  `ko-KR`, `pt-BR`, `zh-CN`). Missing keys fall back to English rather than showing a raw key.

## Known limits

| Symptom | Cause | What to do |
| --- | --- | --- |
| `M`, `N`, `T` confused | They differ by which fingers fold *over* which, which a single camera barely sees | Rotate the hand slightly toward the lens, raise the hold time |
| `U`/`V`, `R` missed | Same silhouette family | Spread the fingers further apart than feels natural |
| Letters repeat | The repeat lock releases only when the hand clearly changes | Drop the hand out of frame between repeated letters |
| Nothing commits | Certainty gate too high, or lighting too dim | Lower the gate toward 0.55, add front light |
| `J`, `Z` read as `I`, `F` | Both letters move; the library teaches a static approximation | Accept the letter and describe the motion in conversation |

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
classifier has no way to tell "fingerspelling four" from "the letter B", and `0` is `O`.

So four of the ten digits are the letter photographs they share a handshape with, and the library
says so in words ("Same handshape as the letter O") rather than pretending otherwise. `1`, `3`, `5`,
`6`, `7` and `8` have handshapes of their own and were drawn for this set.

## Roadmap

- [ ] Two-handed mode for the letters that need it (`B`, `C` variants used in some schools)
- [ ] Word-level prediction over fingerspelling, so `HELO` resolves without the tidy pass
- [ ] Digit recognition with an explicit "numbers" mode to resolve the `V`/`4` ambiguity
- [ ] Optional offline export: run the same page from `file://` with a bundled server shim
- [ ] Signed-in progress sync for the quiz (deliberately absent today)

## Contributing

Issues and pull requests are welcome, especially from Deaf signers and ASL teachers — a correction
from someone who uses the language is worth more than a model improvement.

1. Open an issue describing the handshape, letter or interaction that is wrong.
2. Keep changes dependency-free; the whole point of this repo is that it has no build step.
3. If you touch `locales/`, update all eight files so the key counts stay in parity.
4. Test on a phone as well as a desktop — the layout is mobile-first and the camera path differs.

## Credits

- [MediaPipe Tasks Vision](https://developers.google.com/mediapipe) — hand landmarker and WASM
  runtime, Apache-2.0.
- Type set in system UI fonts; no webfonts are downloaded.
- Built as an Eazo App, then published as a plain static site.

## License

MIT — see [LICENSE](LICENSE).
