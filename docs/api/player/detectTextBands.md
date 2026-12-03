`detectTextBands(video, canvas, options?)` looks at the current frame of a video and finds bands of text that are burned into the picture (a sign, a lower-third title, an on-screen score). The rectangles it returns go straight into `avoidShift()` so the captions move out of their way.

## When to use

- Smart caption position over a video you do not control.
- Any overlay that must avoid on-screen text.
- Not an OCR: it finds where text probably is, not what it says.

## Parameters

- `video`: the `HTMLVideoElement` playing.
- `canvas`: a canvas you give it for the work (not shown). It is resized to 160 by 90.
- `options.rows`: the vertical zones to inspect as `[from, to]` fractions of the height. Default: the bottom 40 % and the top 20 %: `[[0.6, 1], [0, 0.2]]`.
- `options.threshold`: the share of a row's width that must have sharp light-dark edges for the row to count as busy, default `0.14`.

## Returns

An array of `AvoidRect`s (fractions of the frame), one per band; `[]` when the video has no frame yet (no width or ready state under 2), and `null` when the frame cannot be read, which happens with a cross-origin video that taints the canvas. Single busy rows are discarded as noise (a horizon, a fence): a band is at least three sample rows tall.

## Example

```tsx
import { avoidShift, detectTextBands } from "march/player";

const canvas = document.createElement("canvas"); // never added to the page

setInterval(() => {
  const bands = detectTextBands(video, canvas); // [] / bands / null
  if (!bands) return; // cross-origin video: keep the normal position
  const dy = avoidShift({ top: 0.84, bottom: 0.96, left: 0.1, right: 0.9 }, bands);
  captionBox.style.transform = `translateY(${dy * 100}%)`;
}, 500);
```

## Common mistakes

- Treating `null` as "no text": it means "cannot look"; fall back to the normal position.
- Running it every frame: it is a few thousand pixel reads; sample a few times per second.
