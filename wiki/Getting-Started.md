# Getting started

## Open the hosted app

[jivaansh-yadav.github.io/handsthatspeak](https://Jivaansh-Yadav.github.io/handsthatspeak/)

Press **Start camera**, allow the browser prompt, and hold a letter in view.

### Your first thirty seconds

1. Hold **A** — a fist with the thumb alongside the index finger — until the ring around your hand
   closes. An `A` appears in the caption.
2. Spell a two-letter word: `H`, then `I`. Drop your hand out of frame briefly between the two, so the
   repeat lock releases.
3. Press **Speak**. The browser reads the caption back.

If nothing commits after a few seconds, see [Tuning](Tuning.md) — the certainty gate is the usual
culprit.

## Run it locally

```bash
git clone https://github.com/Jivaansh-Yadav/handsthatspeak.git
cd handsthatspeak
python3 -m http.server 3000
```

Open `http://localhost:3000`. There is no install step, no npm, no bundler — the checkout *is* the
site.

Two things to know:

- **Secure context required.** `localhost` counts as secure; a LAN IP such as `http://192.168.1.20`
  does not, and the camera will be blocked. To test from a phone, use an HTTPS tunnel or deploy.
- **First load is the heavy one.** The 7.5 MB landmarker model and the WASM runtime are fetched once
  and cached. After that the app works with the network switched off.

## Deploy

Any static host works. For GitHub Pages:

1. Push the repository to GitHub.
2. *Settings → Pages → Deploy from a branch → `main` / `(root)`*.
3. Nothing else. The `.nojekyll` file is already present.

All asset URLs are relative and resolved through `import.meta.url`, so the same build works at a
domain root or under a subdirectory (`/handsthatspeak/`) without a rebuild.

## File map

| Path | What it holds |
| --- | --- |
| `index.html` | the single page: translate, signs, quiz, about |
| `app.js` | state, camera lifecycle, view routing, quiz, i18n wiring |
| `styles.css` | design tokens and layout, one stylesheet |
| `i18n.js` | nested-JSON dictionary loader with `{{placeholder}}` support |
| `locales/` | 177 keys × 8 languages |
| `src/tracker.js` | MediaPipe HandLandmarker wrapper |
| `src/normalize.js` | palm-scaled geometry |
| `src/letters.js` | the letter classifier |
| `src/smoothing.js` | vote window, hold timer, tidy-words pass |
| `src/overlay.js` | canvas overlay: landmarks, ring, glow |
| `src/speech.js` | `speechSynthesis` wrapper |
| `src/signnotes.js` | photo lookup and per-finger descriptions |
| `assets/letters/web/` | 26 WebP photographs with alpha |
| `assets/numbers/web/` | 10 WebP photographs with alpha |
| `models/` | `hand_landmarker.task` |
| `vendor/mediapipe/` | the WASM runtime, vendored for offline use |
