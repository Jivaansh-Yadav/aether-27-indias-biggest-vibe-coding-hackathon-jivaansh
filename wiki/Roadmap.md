# Roadmap

Ordered by what a real user would notice next, not by what is fun to build.

## Now

- **`M` / `N` / `T` separation.** The three letters differ only in which finger folds over which, a
  depth cue a single camera barely captures. The fix is not more rules but a better feature: the
  signed distance between folded fingertips and the palm normal.
- **Left-handed pass.** Hold every letter with the left hand and record where the rules break. The
  geometry was tuned right-handed.

## Next

- **Word-level prediction.** Fingerspelling produces near-misses (`HELO`), and the tidy pass is a
  blunt instrument. A small on-device dictionary would resolve most of them without a model.
- **Numbers mode.** An explicit toggle, so `V` and `4` stop being the same reading. The classifier
  cannot guess the intent, but the interface can ask for it.
- **Practice words.** Pick a word in the library, step through its letters, then spell it in the live
  view with a score.

## Later

- **Two-handed variants.** Some schools teach `B` and `C` with a supporting hand. Supporting them
  means tracking hand *relationship*, not just two independent hands.
- **Sentence-level speech pacing.** Auto-speak currently fires per word; real conversation needs
  phrase boundaries.
- **Optional signed-in progress.** Sync quiz history across devices — deliberately absent today,
  because it would require the server this project does not have, and the privacy story is worth more
  than a leaderboard.

## Explicitly out of scope

- Continuous sign language translation. That is a different problem with a different data
  requirement, and pretending otherwise would be dishonest.
- Face and mouth morphemes. They matter enormously in ASL and are invisible to a hand landmarker.
- Any cloud inference. The offline, no-upload property is the product, not a constraint to escape.
