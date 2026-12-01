# hands that speak — wiki

**ASL fingerspelling, spoken aloud, entirely in the browser.**

This wiki is the long-form documentation. The [README](../README.md) is the short version; everything
here assumes you have already opened the app once.

| If you want to… | Read |
| --- | --- |
| Open the app and spell your first word | [Getting started](Getting-Started.md) |
| Understand how a handshape becomes a letter | [How recognition works](How-Recognition-Works.md) |
| Stop accidental letters, fix a stubborn letter | [Tuning](Tuning.md) |
| Know what the 26 letters and 10 numbers look like | [Sign library](Sign-Library.md) |
| Practise, or run a class quiz | [Quiz](Quiz.md) |
| Verify the privacy claim for yourself | [Privacy](Privacy.md) |
| Deploy your own copy | [Getting started](Getting-Started#deploy) |
| Debug a camera or voice problem | [Troubleshooting](Troubleshooting.md) |
| Register or judge the project | [Aether '27 submission](Aether-27-Submission.md) |

## The one-paragraph version

A webcam frame goes into MediaPipe's hand landmarker, which returns 21 points. Those points are
divided by palm width so distance and camera scale drop out, then scored against hand-written rules
for each of the 26 letters. A seven-frame majority vote removes single-frame noise, and a hold timer
(the ring around the hand) decides when a letter is deliberate. Committed letters build a caption,
which the browser's own speech synthesis reads aloud. Nothing leaves the device at any step.

## What this project deliberately is not

Fingerspelling is the narrowest slice of ASL. No grammar, no facial expression, no spatial reference,
no continuous signing. It exists to solve one concrete problem: a Deaf person spells a name, a place
or a technical term at a counter, and the hearing person opposite cannot read it. Interpreters are
scarce and expensive; cloud sign-recognition apps need bandwidth and upload a camera feed. This runs
on the phone already in the pocket, offline, for free.
