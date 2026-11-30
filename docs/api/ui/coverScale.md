`coverScale(iw, ih, fw, fh, deg)` answers one question of image cropping: how much must the image be scaled so that,
after being rotated by `deg` degrees, it still **covers** the whole crop frame with no empty corner? The result is the
scale in screen pixels per image pixel at `zoom = 1`. `ImageCropper` multiplies it by the user's zoom to get the real
scale; it is exported so you can build your own cropper or preview with the same geometry.

## Parameters

- `iw`, `ih` — the image's natural width and height in pixels.
- `fw`, `fh` — the crop frame's width and height in screen pixels (see `frameSize`).
- `deg` — the rotation in degrees; any value, negative or beyond 360.

## Returns

A positive number: the larger of the two scales needed to cover the frame horizontally and vertically once the image
is turned. At 0° it is the usual "cover" fit (`max(fw / iw, fh / ih)`); at 45° a square image needs a bigger scale to
fill a square frame, because the rotated image's corners are cut. Divide by it to go back: a frame of `fw` pixels shows
`fw / scale` pixels of the original.

## Example

```ts
import { coverScale } from "march/ui";

// 4000 x 3000 photo, 300 x 300 frame
const flat = coverScale(4000, 3000, 300, 300, 0); // 0.1 (300 / 3000)
const tilted = coverScale(4000, 3000, 300, 300, 30); // a little larger, so no corner shows

// How many original pixels end up across the frame at zoom 2?
const pixelsAcross = 300 / (tilted * 2);
```

## Common mistakes

- Passing the displayed image size instead of the natural size: `iw` and `ih` must be the image's own pixels.
- Forgetting to multiply by `zoom`: this is the scale at zoom 1 only.
- Passing radians: the angle is in degrees.
