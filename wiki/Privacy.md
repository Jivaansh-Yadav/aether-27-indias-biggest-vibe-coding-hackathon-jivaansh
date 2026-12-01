# Privacy

The claim is simple: **nothing about your hands leaves the tab.** This page exists so you can check
it rather than believe it.

## What runs where

| Component | Where it runs | Network |
| --- | --- | --- |
| Hand landmarker (MediaPipe) | WebAssembly in the page, from `vendor/mediapipe` | none — vendored in this repo |
| Model weights (`hand_landmarker.task`, 7.5 MB) | fetched from this site on first camera start | one request to this site, then cached |
| Letter classifier (`src/letters.js`) | plain JS | none |
| Photographs | WebP files in `assets/` | same-site images |
| Interface strings | `locales/*.json` | same-site, one request per language |
| Speech | the browser's own `speechSynthesis` | implementation-defined; on Chrome/Edge desktop some voices are cloud-based, see below |

No analytics, no telemetry, no error reporting, no font CDN, no third-party script tags.

## Verify it

1. Open DevTools → **Network**, clear the log, then start the camera and spell a word.
2. Every request is to the page's own origin. There is no request to a third party.
3. Open DevTools → **Application → Local Storage**. There are three keys: settings, quiz best, theme.
4. Switch the network to **Offline** and reload. The page still loads and still recognises letters,
   because the model and runtime were cached on the first visit.

## What is stored on your machine

| Key | Contents |
| --- | --- |
| settings | hold time, certainty gate, voice, rate, tidy, auto-speak |
| quiz | best score, per pool |
| theme | light or dark, once you have chosen |

Nothing else. Clearing site data removes all of it.

## Camera

- The camera is opened only after you press **Start camera**, and only by `getUserMedia` in this tab.
- Frames are drawn to a `<canvas>` for the landmarker and for the overlay. They are never encoded,
  buffered to disk, or sent anywhere.
- **Stop camera** releases the device; closing the tab does the same.
- The microphone is never requested.

## Speech

`speechSynthesis` is provided by the operating system or the browser. On most desktop browsers the
voices are local. Some Chrome voices (notably "Google …" voices) are synthesised remotely, which means
the *caption text* — not the video — may be sent to the browser vendor when you press Speak.

If that matters for your use case, pick a non-Google voice in **More → Voice**, or simply do not press
Speak: the caption is useful on its own, and it can be copied.

## Deployment note

If you host this yourself, keep two rules: serve everything from one origin, and do not add an
analytics snippet. The privacy story is a property of the whole page, not only of the classifier.
