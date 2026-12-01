# Contributing

Pull requests are welcome, and a correction from a Deaf signer or an ASL teacher is worth more than
any model improvement.

## House rules

1. **No build step.** If a change needs `npm install` to run, it does not belong here. ES modules, a
   stylesheet and a static server are the whole toolchain.
2. **No third-party runtime requests.** No CDN scripts, no webfonts, no analytics. The privacy claim
   is a property of the whole page.
3. **Locale parity.** `locales/` holds 177 keys in eight files. If you add a key, add it to all eight
   — an English-only key is a silent regression for seven languages.
4. **Test on a phone**, not only a desktop. The layout is mobile-first and the camera path differs
   between Safari iOS and Chrome.
5. **Explain the geometry.** If you change a rule in `src/letters.js`, say which handshape it fixes
   and what the previous rule did wrong.

## Good first issues

- Better separation of `M`/`N`/`T` using the relationship between the folded fingertips and the palm
  normal.
- A left-handed test pass: hold each letter with the left hand and record where the rules break.
- A short "practice word" mode in the library: pick a word, step through its letters.
- Translation review for `ja-JP` and `ko-KR` by a native signer of the local sign language — the
  interface strings should describe *that* language's fingerspelling, not ASL's.

## Reporting a handshape problem

Include:

- the letter, and what the app reported instead
- the **seen** ladder at that moment
- hand orientation relative to the camera (palm to lens, palm sideways, angled)
- lighting (front, back, side)

The ladder usually identifies the rule at fault without any further debugging.

## Code map

| File | Responsibility |
| --- | --- |
| `app.js` | state, camera lifecycle, view routing, quiz, i18n wiring |
| `src/tracker.js` | landmarker lifecycle, two-hand selection |
| `src/normalize.js` | palm-scaled features |
| `src/letters.js` | 26 letter rules, runners-up |
| `src/smoothing.js` | vote window, commit timer, tidy words |
| `src/overlay.js` | canvas drawing |
| `src/speech.js` | voice selection and playback |
| `src/signnotes.js` | library content |

## Style

Two-space indent, named exports, no classes where a function will do, comments that explain *why*
rather than *what*. The existing files are the reference.
