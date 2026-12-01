# Tuning

Every control lives under **More** on the translate view and is remembered in `localStorage`.

| Setting | Default | Range | Step | Effect |
| --- | --- | --- | --- | --- |
| Hold time | 520 ms | 250–1400 ms | 50 ms | How long a shape must stay stable before it types |
| Certainty gate | 0.70 | 0.40–0.95 | 0.05 | Minimum classifier score for a letter to count |
| Voice | system default | installed voices | — | Which TTS voice reads the caption |
| Rate | 0.95 | 0.60–1.40 | 0.05 | Speech speed |
| Tidy words | on | — | — | Cleans spelled text before speaking |
| Auto-speak | off | — | — | Speaks each word as it completes |

## Which knob to turn

**Letters appear by accident while you move your hand.**
Raise the hold time to 700–900 ms. The ring becomes your friend: you can watch it and pull the hand
away before it completes.

**Nothing appears, even when you hold a clean letter.**
Lower the certainty gate to 0.55–0.60 first, then check lighting. A backlit hand is the most common
cause — the classifier sees a silhouette with no depth cues.

**`M`, `N` and `T` keep coming out wrong.**
These three differ only in which fingers fold *over* which, which is a depth cue a single camera
barely captures. Rotate the hand 15–30° toward the lens and raise the gate toward 0.80.

**The same letter types twice.**
The repeat lock releases only when the hand clearly changes shape or leaves the frame. Either drop
the hand between letters, or use the backspace button.

**Speech is too fast or the wrong accent.**
Rate, then voice. Voice lists come from the operating system — on a minimal Linux install the list
may be empty, in which case the caption still works but nothing is spoken.

## Sensible presets

| User | Hold | Gate | Notes |
| --- | --- | --- | --- |
| First attempt | 800 ms | 0.60 | Maximum forgiveness; slower to type |
| Everyday use | 520 ms | 0.70 | The defaults |
| Confident signer | 350 ms | 0.80 | Fast, needs clean framing |
| Classroom demo | 900 ms | 0.65 | Lectern distance, projected screen |

## Resetting

There is no reset button by design — the sliders are the state. To start over, open the browser's
site-data panel and clear storage for the page; settings, quiz best and theme are the only three keys
stored, so nothing else is lost.
