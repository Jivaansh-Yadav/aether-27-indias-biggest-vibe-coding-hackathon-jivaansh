# Aether '27 submission

**Project:** hands that speak
**Team:** Quiet Signal
**Category:** Accessibility / applied computer vision
**Department:** Computer Science and Engineering
**Repository:** [Jivaansh-Yadav/aether-27-indias-biggest-vibe-coding-hackathon-jivaansh](https://github.com/Jivaansh-Yadav/aether-27-indias-biggest-vibe-coding-hackathon-jivaansh)
**Live:** [jivaansh-yadav.github.io/aether-27-indias-biggest-vibe-coding-hackathon-jivaansh](https://jivaansh-yadav.github.io/aether-27-indias-biggest-vibe-coding-hackathon-jivaansh/)

## Problem statement

Deaf people fingerspell names, places and jargon all day — the words that have no established sign —
and hearing people cannot read them. Interpreters are scarce and expensive; existing apps need a
cloud connection and upload camera frames. We built an on-device translator that reads fingerspelling
in any browser and speaks it aloud.

## The one-liner

Real-time ASL fingerspelling → speech, running entirely in the browser: MediaPipe hand landmarks, a
hand-written geometric classifier, and the Web Speech API, with nothing leaving the device.

## What is actually built

- 26-letter recogniser, live from the webcam, with a confidence ladder that shows when it is torn.
- Hold-timer commit and a seven-frame vote, so a passing hand does not type a letter.
- Caption with speak, auto-speak, space, backspace, clear and a tidy-words pass.
- Reference library: 26 letters and 10 numbers, one studio photograph each, described finger by
  finger.
- Ten-question quiz over letters or numbers, three directions, persisted best score.
- Eight interface languages, light and dark themes, tuning that is remembered.

## What is not built, stated plainly

- Not a sign language translator. Fingerspelling only: no grammar, no facial expression, no
  continuous signing.
- Not a trained network. Geometry is inspectable, tiny and offline, but conservative on `M`/`N`/`T`
  and `U`/`V`/`R`.
- Not a substitute for a Deaf teacher. The next step is a Deaf signer's review, and we will treat
  their corrections as the specification.

## Three-minute demo script

1. **0:00** — Open the live URL. Point at the badge row: on-device, nothing uploaded.
2. **0:15** — Press Start camera. Hold **A**; the ring closes; `A` appears. Spell `H`, `I`, `!`.
   Press Speak. The word is read out.
3. **0:45** — Show the **seen** ladder while `M` is mis-read, and explain why: the three letters differ
   only in which finger folds over which, which one camera barely sees.
4. **1:15** — Open **Signs**. Show a letter entry: photograph, per-finger description.
5. **1:45** — Open **Quiz**, run three questions in mixed mode, show the streak and best score.
6. **2:15** — DevTools → Network, clear, spell again: zero third-party requests. DevTools → Application
   → Local Storage: three keys only.
7. **2:40** — Switch the language to Japanese, then the theme to light: the same product, not a demo.

## Why it wins on the stated criteria

| Criterion | Evidence |
| --- | --- |
| Real user value | Solves one concrete daily failure: a spelled name at a counter that nobody can read |
| Technical depth | Custom geometric classifier, normalised landmarks, vote window, commit timer — no wrapper around a model |
| Privacy | No account, no upload, no third-party request; verifiable in DevTools in ten seconds |
| Craft | Mobile-first layout, eight locales, light and dark, honest error and empty states |
| Honesty | The app documents its own failure modes instead of hiding them |
