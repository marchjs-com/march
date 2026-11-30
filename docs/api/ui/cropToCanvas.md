`cropToCanvas(img, state, view, opts?)` draws the cropped result onto a canvas: it takes the image, the crop state and the
size of the on-screen view, and paints exactly what lies inside the frame, with the pan, zoom, rotation and mirror
applied. `ImageCropper` uses it for its live preview and for `toCanvas()` / `toBlob()`. Call it yourself when you keep
the `CropState` in your own store and want to produce the result later, for example before an upload.

## Parameters

- `img` — anything the canvas can draw: a loaded `<img>`, an `ImageBitmap`, another canvas. The natural size is taken
  from `naturalWidth` / `naturalHeight` (or `width` / `height`; 1 if unknown). The image must be same-origin, a `data:` or
  `blob:` URL, or served with CORS; a tainted canvas cannot be read back with `toBlob`.
- `state` — the `CropState` (zoom, rotate, flip, x, y, aspect, w, h).
- `view` — `{ width, height }` of the on-screen crop view the state was made in. The frame is a share of it, so the same
  state needs the same view size to give the same crop.
- `opts.width` — output width in pixels. Default: the image's own resolution across the frame (no resampling loss).
  Capped at 4096. The height follows the frame's aspect.
- `opts.canvas` — an existing canvas to draw into (it is resized); otherwise a new `<canvas>` is created.

## Returns

The canvas (the one in `opts.canvas`, or a new one). If the browser gives no 2D context the canvas is returned unpainted.

## Example

```tsx
import { ImageCropper, cropToCanvas } from "march/ui";

// Crop with the component, then render a 512 px wide copy of the same state later
async function exportAvatar(img: HTMLImageElement, state: CropState, view: { width: number; height: number }) {
  const canvas = cropToCanvas(img, state, view, { width: 512 });
  return new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.9));
}
```

## Common mistakes

- Passing `view` as the image size: it is the size of the crop area on screen that the state was made in.
- Using an image from another origin without CORS: drawing works but `toBlob` / `toDataURL` throw a security error.
- Calling it before the image has loaded: `naturalWidth` is 0, so the output is meaningless. Wait for `load`.
- Asking for a huge `width`: the output is capped at 4096 px.
