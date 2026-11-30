`clampPan(state, iw, ih, fw, fh)` keeps the image under the crop frame: it takes the pan stored in a `CropState` and
returns the nearest pan at which the frame is still completely inside the (zoomed, rotated) image. `ImageCropper` calls
it after every drag, key press, zoom or rotation so the person can never drag the picture away and expose empty space.
Use it when you build your own cropper on the same state.

## Parameters

- `state` — a `CropState`: it provides `x`, `y` (the pan), `zoom` and `rotate` (see `DEFAULT_CROP`).
- `iw`, `ih` — the image's natural size in pixels.
- `fw`, `fh` — the frame's size in screen pixels.

## Returns

A tuple `[x, y]`: the corrected pan, in **frame units** (1 = one frame width for `x`, one frame height for `y`), the same
unit as `state.x` and `state.y`. If the pan is already valid it comes back unchanged. When the image has no spare room on
an axis (zoom 1 and the frame fits exactly) that axis returns 0. The function does not modify `state`.

## How it works

The real scale is `coverScale(...) * state.zoom`. The pan is rotated into the image's own axes, limited to half of the
extra image size on each axis (the image minus the space the rotated frame needs), and rotated back. That is why the
limits stay exact at any angle, not just at 90° steps.

## Example

```ts
import { DEFAULT_CROP, clampPan } from "march/ui";

const state = { ...DEFAULT_CROP, zoom: 2, x: 5, y: 0 }; // dragged far to the right
const [x, y] = clampPan(state, 4000, 3000, 300, 300);
// x is now a small number: the frame rests against the image's edge instead of floating outside it
const next = { ...state, x, y };
```

## Common mistakes

- Passing a pan in pixels: `x` and `y` are fractions of the frame.
- Expecting it to clamp the zoom: only the pan is corrected; `ImageCropper` limits the zoom to `1`–`maxZoom` itself.
- Using the displayed image size for `iw` / `ih`: use the natural size.
