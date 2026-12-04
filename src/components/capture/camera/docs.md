# Camera

A phone-style camera over a full-bleed viewfinder. Seven modes on a ModeDial (photo, video, portrait, burst, timer,
QR, document); dark glass controls on top (flash, timer, grid, level, mirror) and below (looks, zoom, gallery · shutter
· flip). Tap to focus and expose (FocusReticle; hardware where the camera has it, else the picture brightens), pinch or
the ZoomControl to zoom, a self-timer with CountdownOverlay, composition grids (ViewfinderGrid) and a level
(LevelIndicator). Every shot blinks, flies into the gallery thumbnail, a burst fans out a stack; flipping turns the
picture in 3D. The camera starts only from a press ("Open camera"); a page that blocks it, a refusal or a missing camera
shows the message and "Use demo" (a drawn scene), and `source` may also be a MediaStream, a `<video>` or a `<canvas>`.
AI work is yours, through hooks: `segment` (a person mask for portrait blur), `detectCode` (QR where the browser has no
BarcodeDetector), `scanner` (document corners).

```tsx
<Camera onPhoto={(blob, meta) => upload(blob, meta)} onVideo={(blob) => save(blob)} onEdit={(blob) => openEditor(blob)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `source` | `"camera"` `"demo"` MediaStream `<video>` `<canvas>` | `"camera"` | the camera starts on a press |
| `modes` / `mode` / `onModeChange` | list / mode | all seven / `"photo"` | the dial; controlled with both |
| `aspect` | `"3:4"` `"9:16"` `"1:1"` `"16:9"` `"full"` | `"full"` | viewfinder and photo shape |
| `facing`, `audio` | `"user"` / `"environment"`, boolean | `"user"`, `false` | first camera; sound with video |
| `onPhoto`, `onVideo` | `(blob, meta) => void` | | `meta`: `{ mode, width, height, facing, filter, zoom, mirror, duration?, burst?, time }` |
| `onEdit`, `onOpenGallery` | `(blob, meta) => void` | | an Edit button by the last shot; the thumbnail |
| `onCode` | `(text) => void` | | QR mode; never opened by itself |
| `segment`, `detectCode`, `scanner` | hooks | | portrait mask, code reader, page corners |
| `filters` / `filter` / `onFilterChange` | `CameraFilter[]` / id | `cameraFilters()` / `"none"` | the looks bar (`{ id, label, css?, apply?, swatch? }`) |
| `timer` | `3` / `10` | `3` | T cycles it |
| `maxZoom` | number | `5` | the camera's own maximum with hardware zoom |
| `maxDuration` | ms | | a video stops by itself (the ring fills) |
| `photoType` | mime | `"image/jpeg"` | |
| `mirror` | boolean | `true` | the front camera, preview and photo alike |
| `controls` | boolean | `true` | `false`: the bare viewfinder (keys still work) |
| `grid` | boolean / `"thirds"` `"golden"` `"square"` `"crosshair"` `"diagonal"` | `true` | the button, off, or on from the start |
| `level`, `flash`, `mirrorButton`, `flip`, `zoom`, `filtersBar`, `modeDial`, `demo`, `haptics`, `keys` | boolean | `true` | parts and behaviours off |
| `gallery` | boolean / node | `true` | the last-shot thumbnail |
| `startScreen` | `(start) => node` | | your own start screen |
| `actions` | node | | more buttons in the top bar |
| `animations` | `{ shutter, fly, flip, burst, flash }` each `boolean` or `(el) => …` | all on | each one off or replaced |
| `motion` | `false` / `"none"` | | no animation (reduced motion too) |
| `labels` | object | translated | every text |
| `class` | class value | | |

## Accessibility

A region named "Camera". Space takes the photo (or starts / stops a video), F flips, G shows the grid, T sets the
timer, Escape stops a recording or cancels the countdown; every glass button is a named IconButton with its key in the
tooltip, toggles carry `aria-pressed`, the dial is a radio group, the zoom a slider. A polite live region says what
happened ("Photo taken", "Recording stopped, 0:12", "Code found: …"); the recording time is a timer. The start and off
screens are alerts with the browser-independent message. Reduced motion removes the blink, fly, flip and burst.

## Composed of

IconButton, Button, Chip, CaptureButton, CountdownOverlay, ViewfinderGrid, LevelIndicator, FocusReticle, ZoomControl,
ModeDial
