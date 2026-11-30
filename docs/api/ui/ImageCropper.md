`ImageCropper` lets a person crop, zoom, rotate and mirror an image before you use it: an avatar, a cover photo, a product
picture. A frame sits fixed in the middle of a view; the image moves under it. The component shows the view, an aspect
ratio picker, rotate / mirror / reset buttons, zoom and angle sliders and a live preview with the result's size. The
result is read through a small API (`toBlob`, `toCanvas`), so you can upload the cropped pixels, and the crop itself is a
plain object (`CropState`) you can bind, store and restore.

## When to use

- Cropping a picture to a shape the app needs (square profile photo, 16:9 banner) with rotation and zoom: **ImageCropper**.
- Just showing an image, with fit and lazy loading: **Picture**.
- Choosing a file in the first place: **FileUpload**; pass the chosen file's `blob:` URL to ImageCropper's `src`.
- Cropping on the server or by fixed rules (always centre-cover to 400 px): do it with `cropToCanvas` or server code;
  no UI needed.

## How it works

`ImageCropper` runs once and returns a Card. The crop is a `CropState`: `{ zoom, rotate, flip, x, y, aspect, w, h }`
(see `DEFAULT_CROP`). It follows the usual March control model: `bind:value={$crop}`, or `value` plus `onChange`. If you
give no value it keeps its own state, starting from `DEFAULT_CROP`. A value you set from outside is merged in.

- **Geometry.** The frame has a fixed centre. The image is always scaled so that it **covers the frame at any angle**:
  zoom 1 is the smallest scale that does that (`coverScale`), and the pan is clamped (`clampPan`) so no empty space can
  show. `zoom` runs from 1 to `maxZoom` (default 4). `x` and `y` are the image's offset from the centre in frame units.
- **Frame and aspect.** Drag a corner handle to resize the frame (between 15% and 100% of the view; with a fixed aspect
  it grows evenly). The aspect row offers Free, 1:1, 4:3, 16:9, 3:4, 9:16. Giving the `aspect` prop fixes the ratio
  and hides the row; `aspects` replaces the choices (`{ label, value }`, `value: null` is free) or `false` hides them.
- **Input.** Drag the image to pan; mouse wheel zooms; the buttons rotate by 90°, mirror and reset (Reset keeps the aspect);
  the sliders set zoom and a fine angle (-45° to 45°, on top of the nearest quarter turn).
- **Preview.** A small canvas (240 px wide) redraws, debounced, whenever the crop changes; under it a caption such as
  "640 × 480 px" tells how many source pixels the result contains.
- **Result.** Pass `api={(c) => cropper = c}` to receive `{ toCanvas(width?), toBlob(type?, quality?, width?), reset() }`.
  `toBlob` defaults to `"image/png"`; the default width is the image's real resolution across the frame (capped at
  4096). Both return `null` before the image has loaded. The API is handed over right after the component is created.
- **Image source.** The `<img>` is loaded with `crossorigin="anonymous"`: use a same-origin URL, a `data:` / `blob:` URL
  or a server that sends CORS headers, otherwise the canvas is tainted and `toBlob` fails.
- **Read-only.** `readonly` or `disabled` blocks panning, zooming, keys and buttons.

## Props

- `src` — the image URL (required).
- `alt` — a description of the image; it is added to the crop area's accessible name.
- `value` / `bind:value` / `onChange` — the `CropState`.
- `aspect` — a fixed width / height ratio (`1`, `16 / 9`); `null` means free. Hides the aspect row.
- `aspects` — own aspect choices, or `false` to hide the row.
- `maxZoom` — highest zoom; default 4. Lowering it pulls the current zoom back.
- `preview` — `false` removes the live preview.
- `size` — `false` hides the "W × H px" caption.
- `grid` — `false` removes the rule-of-thirds grid in the frame.
- `hint` — `false` visually hides the key hint (it stays for screen readers).
- `tools` — `true`, `false` or a list of `"rotateLeft" | "rotateRight" | "mirror" | "reset"` to keep.
- `sliders` — `true`, `false` or `["zoom"]` / `["angle"]`.
- `api` — receives the `ImageCropperApi`.
- `labels` — your own texts: `cropper`, `area`, `role`, `hint`, `free`, `aspect`, `rotateLeft`, `rotateRight`, `mirror`,
  `reset`, `zoom`, `angle`, `result`.
- `disabled`, `readonly`, `class` — the usual control props.

## Example

```tsx
import { ImageCropper, Button, DEFAULT_CROP } from "march/ui";
import type { ImageCropperApi } from "march/ui";

export function AvatarEditor(props: { src: string; onDone: (file: Blob) => void }) {
  // A square crop; the state could be saved and restored later
  let $crop = { ...DEFAULT_CROP, aspect: 1 };
  let cropper: ImageCropperApi | undefined;

  const save = async () => {
    // A 512 px wide WebP of exactly what is inside the frame
    const blob = await cropper?.toBlob("image/webp", 0.9, 512);
    if (blob) props.onDone(blob);
  };

  return (
    <>
      <ImageCropper src={props.src} alt="Profile photo" bind:value={$crop} aspects={false} maxZoom={6} api={(c) => (cropper = c)} />
      <Button variant="primary" on:click={save}>Save avatar</Button>
    </>
  );
}
```

## Accessibility and keyboard

The crop area is a focusable group with a role description ("cropper") and a key hint linked by `aria-describedby`.
When focused: arrow keys pan by 1% of the frame (Shift: 5%), `+` / `=` and `-` zoom, `[` and `]` rotate by 1°, `R` and
Shift+`R` by 90° either way, `F` mirrors. The buttons have names (`labels`), mirror is a toggle (`aria-pressed`), and the
sliders have labels. Corner handles are for the pointer only (`aria-hidden`); keyboard users change the frame with the
aspect choices.

## Common mistakes

- Using a cross-origin image without CORS and then calling `toBlob`: it throws a security error. Fetch it as a blob or
  proxy it.
- Expecting `toBlob` before the image has loaded: it resolves with `null`.
- Storing the `CropState` and applying it to a different image: the numbers are fractions of the frame for that image;
  reset when the source changes.
- Setting `aspect` and still expecting the aspect row: a fixed `aspect` hides the choices.
