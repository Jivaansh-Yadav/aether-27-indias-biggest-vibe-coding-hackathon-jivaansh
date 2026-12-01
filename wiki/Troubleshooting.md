# Troubleshooting

## The camera never starts

| Check | Fix |
| --- | --- |
| Are you on `https://` or `localhost`? | `getUserMedia` requires a secure context. A LAN IP such as `http://192.168.1.20:3000` will be refused. Use a tunnel or deploy. |
| Did you block the permission earlier? | Click the padlock in the address bar → Camera → Allow, then reload. |
| Is another app holding the camera? | Zoom, Teams, OBS and some drivers take exclusive control. Quit them. |
| Safari on iOS | The prompt must follow a user gesture; the **Start camera** button provides it. Do not autoplay the start. |

## The stage says "no video yet" forever

The button did not reach the camera. Open the browser console: a `NotAllowedError` means the
permission was denied; a `NotFoundError` means no camera device is visible to the browser (common in
containers and headless sessions). There is deliberately no fake-hand fallback, so the app stops here
rather than pretending.

## Letters will not commit

1. Lower **certainty gate** to 0.55–0.60.
2. Add front light — a backlit hand reads as a silhouette and the classifier has no depth cues.
3. Hold the hand at arm's length, whole hand in frame, palm toward the camera.
4. Watch the **seen** ladder: if it flickers between two letters, the hand is genuinely ambiguous to a
   single camera (usually `M`/`N`/`T` or `U`/`V`/`R`). Rotate the hand slightly.

## Letters commit too easily

Raise **hold time** to 700–900 ms. The ring gives you a moment to withdraw the hand.

## The same letter repeats

The repeat lock releases only when the hand clearly changes or leaves the frame. Drop the hand out of
view between identical letters, or use Backspace.

## Nothing is spoken

- The voice list comes from the operating system. A minimal Linux install often has none: the caption
  still works but nothing is said.
- Some browsers block speech until a user gesture; pressing **Speak** is that gesture.
- Check the rate is not 0 and the tab is not muted.

## Speech is in the wrong language or accent

**More → Voice**. The voice is independent of the interface language.

## The interface language is wrong / falls back to English

The eight locales are complete (177 keys each). If a locale file fails to load — for example because
you opened `index.html` from the filesystem instead of a server — the loader falls back to English
rather than showing raw keys. Serve the folder over HTTP.

## It is slow on the first attempt

The first **Start camera** fetches 7.5 MB of model plus the WASM runtime. On a slow link this takes a
few seconds; afterwards it is served from cache and the app works offline.

## It breaks on a subdirectory deploy

All URLs are relative and resolved through `import.meta.url`. If you edit paths by hand, keep them
relative — an absolute `/src/...` will break a project Pages site served from `/repo-name/`.

## Reporting a bug

Include: browser and version, OS, whether the camera started, which letter mis-read and what the
**seen** ladder showed at that moment. That last detail is usually enough to identify the rule at
fault.
