# Quiz

The **Quiz** tab turns the library into practice. It is the part of the app a learner will use most.

## Shape of a round

- **10 questions**, drawn at random from the pool you choose.
- **Two pools:** letters (26) or numbers (10). The questions and their wording follow the pool.
- **Three directions:**
  - `sign → letter` — you see a photograph, you pick the letter
  - `letter → sign` — you see a letter, you pick the photograph
  - `mixed` — both, shuffled
- **Immediate feedback.** A wrong answer shows the correct handshape rather than only a red mark.
- **Progress bar and counter** across the top.
- **Streak** within the round — consecutive correct answers.
- **Best score** persists in `localStorage`, so closing the tab does not erase it.

## Why a quiz at all

Fingerspelling is learned by retrieval, not by browsing. Reading a handshape in a photograph and
producing its letter is the same skill the camera asks for, minus the framing problems. A learner can
therefore build the mapping in the quiz and then bring the hand to the live view.

The quiz is also the honest test of the library: if a photograph is ambiguous enough that two people
disagree on its letter, the quiz round will surface it.

## Classroom use

- A round is ten questions, so a round fits comfortably in a five-minute slot.
- The **numbers** pool is useful for beginners; the handshapes are more distinct than `M`/`N`/`T`.
- Because everything is client-side, a whole class can run rounds with the network switched off after
  the first page load.
- Score is stored per-browser only. There is no leaderboard and no account — deliberately, since a
  leaderboard would require the server this project does not have.

## Limits

- The numbers quiz includes `2`, `4`, `9` and `0`, which are the shared handshapes. Their entries say
  so, but a learner can be shown the same photograph under two different labels in different rounds.
  That is a property of ASL, not a bug in the quiz.
- `J` and `Z` are still images, so the quiz tests recognition of the approximation, not the motion.
