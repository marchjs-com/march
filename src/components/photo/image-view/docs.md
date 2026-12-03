# ImageView

Shows an image through an edit list (`march/image` ops), fast enough to follow a slider. The source is decoded once
into a base raster (long edge capped by `maxSide`). The ops up to the last non-colour op (crop, blur, clarity,
vignette…) run on the CPU in slices and are cached by their JSON; the colour ops after them fuse into one 3D LUT drawn
on the GPU (WebGL2), so moving a colour slider redraws the full image every frame. Without WebGL2 the same runs on a
Canvas 2D; while the CPU is busy a CSS-filter preview stands in. While `dragging` (or between `api.beginDrag()` and
`api.endDrag()`) a smaller preview raster is used, then the full one. Every new render crossfades over the last.

Compare with the original: press and hold the image (or hold the `\` key) — `compare="hold"`, the default —, a
BeforeAfter divider (`compare="split"`), or both side by side (`compare="side"`).

```tsx
import { ImageView } from "march/photo";
import { imageDoc } from "march/image";
import { exposure } from "march/image/ops/exposure";
const doc = imageDoc(); doc.add(exposure(0.4));
<ImageView src={file} doc={doc} alt="Beach at noon" api={(v) => view = v} />
const blob = await view.toBlob({ type: "image/webp", quality: 0.85 })
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `src` | File, Blob, URL, `<img>`, canvas, bitmap or `Raster` | — | a URL must be CORS-readable |
| `ops` / `doc` | `ImageOp[]` (accessor) / `imageDoc()` | — | the edit list; `doc` wins |
| `renderer` | `"auto"`, `"webgl"`, `"canvas"`, `"css"` | `"auto"` | read once; `css`: CSS filters only |
| `compare` | `"hold"`, `"split"`, `"side"`, `"off"` | `"hold"` | |
| `dragging` | boolean (accessor) | — | preview resolution while true |
| `previewSide` | number | `1024` | long edge of the preview raster |
| `maxSide` | number | `2048` | long edge of the base raster |
| `crossfade` | ms | `220` | `0`: none |
| `motion` | boolean | — | `false`: no crossfade, no fades |
| `ratio` | CSS aspect-ratio | the image's | e.g. `"1 / 1"` |
| `fit` | `"contain"`, `"cover"` | `"contain"` | for a `ratio` other than the image's |
| `lutSize` | number | `33` | LUT grid of the colour ops |
| `alt` | string | — | the accessible name |
| `badges` | boolean | `true` | the "Original" / "Edited" chips |
| `zoom` | `boolean` or ZoomPan options (`zoom`, `setZoom`, `min`, `max`, `controls`, `wheel`, `pixelGrid`, `onZoom`, `api`, `labels`) | `false` | zoom and pan (ZoomPan) in the `hold` / `off` modes; the edit and the original zoom together |
| `onRender` | `(info) => void` | — | `{ width, height, renderer, preview }` after each render |
| `onError` | `(error) => void` | — | the source could not be loaded |
| `api` | `(api) => void` | — | `original()`, `raster()`, `render(full?)`, `toBlob(opts)`, `beginDrag()`, `endDrag()`, `showOriginal(on)` |
| `labels` | `{ image, original, edited, hint, loading, error, role }` | — | own texts |
| `class` | class value | — | on the root (`m-iv`) |

```tsx
<ImageView src={raster} ops={$ops} compare="split" labels={{ original: "Önce", edited: "Sonra" }} />
<ImageView src={url} ops={$ops} dragging={$sliding} ratio="1 / 1" fit="cover" crossfade={0} />
```

With `zoom` the picture sits in a ZoomPan (wheel / pinch / + − zoom, drag pans, 0 fits, 1 is 100 %; its content size
is the drawn image). A drag pans there, so the original shows on a long press that does not move, or while `\` is held.

```tsx
<ImageView src={raster} ops={$ops} zoom={{ max: 8, controls: ["out", "percent", "in", "fit"], onZoom: (z) => $z = z }} />
```

## Accessibility

- The picture is one image (`role="img"`) named by `alt` (or `labels.image`); `aria-busy` is set while it loads or renders,
  and a load error is announced (`role="alert"`).
- In `compare="hold"` the view is a group with one tab stop: holding the `\` key (or a long press, or the pointer held down)
  shows the original, and a hidden hint (`labels.hint`) says so. When zoomed, ZoomPan's view is the tab stop and the key
  still works.
- `compare="split"` and `"side"` use BeforeAfter, whose divider is a slider with its own keyboard and name.
- The "Original" / "Edited" badges are decoration (`aria-hidden`); with `motion` off or reduced motion the crossfades are
  instant.
