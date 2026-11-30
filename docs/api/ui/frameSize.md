`frameSize(state, vw, vh)` computes how big the crop frame is on screen. The frame is a rectangle fixed at the centre of
the crop view; its size is stored as a share of the view (`state.w`, `state.h`, 0 to 1) and, when an aspect ratio is
chosen (`state.aspect`), it is shrunk on one side to keep that ratio. `ImageCropper` uses it everywhere (pan limits,
output size, drawing); use it to get the same pixel size for your own overlay or export.

## Parameters

- `state` — a `CropState`; `w`, `h` and `aspect` matter here.
- `vw`, `vh` — the crop view's width and height in pixels.

## Returns

A tuple `[fw, fh]` in pixels. Without an aspect it is `[w * vw, h * vh]`. With `aspect` (width / height) the frame is
fitted inside that box: if the box is too wide, the width is reduced to `fh * aspect`; otherwise the height is reduced
to `fw / aspect`. Each side is at least 16 px, so a tiny view or a tiny `w` never produces a zero-size frame.

## Example

```ts
import { DEFAULT_CROP, frameSize } from "march/ui";

// Free frame in a 600 x 400 view: 84% of each side
frameSize(DEFAULT_CROP, 600, 400); // [504, 336]

// 1:1 frame: the longer side shrinks to match the shorter one
frameSize({ ...DEFAULT_CROP, aspect: 1 }, 600, 400); // [336, 336]
```

## Common mistakes

- Using it before the view is measured: with `vw = vh = 0` you get the 16 px minimum. Measure first (ImageCropper waits
  for the view's size).
- Treating `aspect` as height / width: it is width divided by height (16:9 is `16 / 9`).
