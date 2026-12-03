# CropBox

A crop frame laid over any content: a picture, an ImageView, a canvas. The value is `{ x, y, w, h }` as 0–1 shares of
the content plus `angle` in degrees: the content turns under the frame and grows so it still covers its box. Drag the
frame to move it, one of its 8 handles to resize it (the aspect is kept, the opposite side stays), or press outside it
to draw a new frame. While dragging, the frame may stretch a little past the edges or below the smallest size; on
release it springs into place. Below the area: aspect presets, an auto-straighten button (reads `source` with
`detectHorizon`) and a reset. Keys on the frame: arrows move it by 1 %, Shift + arrows resize it, `[` `]` turn the
picture by 0.5°. The geometry is physical (an image is not mirrored in right-to-left pages); the controls follow the
writing direction.

```tsx
import { CropBox } from "march/photo";
<CropBox bind:value={$crop} aspect={1} grid="golden" source={raster} onCommit={(c) => save(c)}>
  <ImageView src={raster} />
</CropBox>
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `children` | node | — | the content to crop |
| `value` / `bind:value` | `CropRect` | whole content | `{ x, y, w, h, angle }` |
| `aspect` / `bind:aspect` | number or `null` | `null` (free) | width / height of the frame |
| `aspects` | `CropAspect[]` or `false` | Free, 1:1, 4:5, 4:3, 3:2, 16:9, 9:16 | |
| `shape` | `"rect"`, `"circle"` | `"rect"` | circle: 1:1, round shade |
| `grid` | `"thirds"`, `"golden"`, `"diagonal"`, `"none"` | `"thirds"` | |
| `source` | `Raster` | — | for the auto-straighten button |
| `minSize` | 0–1 | `0.08` | |
| `controls` | boolean or `("aspects" \| "straighten" \| "reset")[]` | `true` | |
| `motion` | boolean | — | `false`: the frame jumps into place |
| `onChange`, `onCommit` | `(rect) => void` | — | every change / a finished one |
| `labels` | `{ cropper, frame, role, hint, free, aspect, straighten, reset, top, bottom, start, end, topStart, topEnd, bottomStart, bottomEnd }` | — | own texts |
| `readonly`, `disabled` | | | |
| `class` | class value | — | on the root (`m-cb`) |

Pure helpers: `fitCrop(rect, { aspect, ratio, min })`, `resizeCrop(rect, hx, hy, dx, dy, opts)`, `frameCoverScale(w, h, deg)`,
and `cropParams(rect, width, height, shape?)`: the value as march/image `crop` params for the real image
(`render(raster, [crop(cropParams($crop, raster.width, raster.height))])`).

## Accessibility

- The frame is a focusable group (`aria-roledescription` "crop frame") whose name says its size as a share of the
  picture ("Crop frame: 80 % × 60 %"); a hidden description lists the keys.
- Keys: arrows move the frame, Shift + arrows resize it from the end / bottom edge, `[` and `]` turn the picture by
  half a degree. A finished change is announced once, never while dragging.
- Each handle carries its name (`aria-label` and a tooltip) for pointer users; the grid lines are hidden from screen
  readers. `disabled` takes the frame out of the tab order.
- The frame follows the picture, not the writing direction: image coordinates are the same in right-to-left pages.
