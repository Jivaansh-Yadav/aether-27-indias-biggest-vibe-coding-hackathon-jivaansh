# Accessibility and languages

## Interface

- Every control is a real `<button>`, `<input>` or `<details>`; nothing is a div pretending to be a
  control, so keyboard order follows reading order.
- Focus is always visible: the stylesheet keeps a `:focus-visible` ring on all interactive elements.
- The signs and quiz sheets are dismissible with **Esc** as well as the close button and the scrim.
- `<details>` disclosures under **More** are native, so they are announced correctly and open with
  Enter or Space.
- The caption is a polite live region, so a screen-reader user hears each committed letter without
  watching the stage. Toasts are visual only.

## Motion

The only continuous animation is the hold ring around the detected hand, and it carries meaning — it
is the commit timer. Everything else is a short transform on entry. There is no parallax, no autoplay
video and no decorative loop.

## Colour and contrast

Light and dark are designed as a pair, not a filter: both were checked for body-text contrast above
4.5:1 and for the caption against the stage. The theme follows the operating system on a first visit,
then remembers your choice.

## Languages

177 keys, complete parity across eight locales:

| Code | Language |
| --- | --- |
| `en-US` | English |
| `de-DE` | German |
| `es-ES` | Spanish |
| `fr-FR` | French |
| `ja-JP` | Japanese |
| `ko-KR` | Korean |
| `pt-BR` | Portuguese |
| `zh-CN` | Chinese |

The picker includes an **Auto** option that follows the browser's language. Missing keys fall back to
English rather than rendering a raw key, so a partially translated locale degrades quietly.

Typography uses system font stacks only — no webfont is downloaded — with explicit CJK fallbacks
(`Noto Sans SC`, `PingFang SC`, `Hiragino Sans GB`, `Microsoft YaHei`) so Chinese and Japanese text
does not fall back to a mismatched face.

## Camera-dependent interaction

The live view assumes sight and one working hand. The **Signs** and **Quiz** tabs require no camera at
all, which makes the reference content usable by anyone who cannot or does not want to turn a camera
on — including in a classroom, on a locked-down device, or in a low-bandwidth setting.

## What is not solved

- Fingerspelling recognition is inherently a visual task; there is no audio-only equivalent.
- The caption is text, so a Deaf user reading the screen and a hearing user listening are both served,
  but a Deaf–Deaf pair gains nothing from the speech step.
- The geometry was tuned against right-handed signing. Left-handed signing has not been tested at
  length, and mirroring is not something the classifier does for you.
