# PhotoBooth

An event photo booth. One press (or Space) starts a session: `shots` photos (1–6, default 4), each after a
CountdownOverlay with a tick ring, a white flash and a rotating "pose!" prompt; each photo flies from the viewfinder
into its slot of the strip beside it. The print is drawn on a canvas — a vertical strip, a 2-column grid or a
polaroid, a frame theme (classic, night, confetti, hadi with the theme's four brand colours, or your own), a caption
with the title and the date in the page's locale, and the chosen filter — and develops like an instant photo when the
session ends. Retake, Download, Share (the file, where the browser can) and Edit follow. The camera starts on the first
press; a blocked, refused or missing camera shows the reason and "Use demo". `kiosk` makes targets bigger, lets Space
start from anywhere on the page and resets after `resetAfter` idle seconds.

```tsx
<PhotoBooth source="demo" shots={4} layout="strip" frame="hadi" title="HADİ Fest" onDone={(image, shots) => upload(image)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `source` | `"camera"` / `"demo"` / MediaStream / `<video>` / `<canvas>` | `"camera"` | the camera is asked on the first press |
| `shots` | 1–6 | 4 | photos per session |
| `countdown` | seconds | 3 | before each photo (0 = none) |
| `interval` | ms | 900 | pause after each photo |
| `layout` | `"strip"` / `"grid"` / `"polaroid"` | `"strip"` | |
| `frame` | `"classic"` / `"night"` / `"confetti"` / `"hadi"` / BoothFrame | `"classic"` | `{ paper, ink, muted, edges, edgeWidth, font, decorate(ctx, w, h, rand) }` |
| `title` / `date` / `dateFormat` | string / date / Intl options; `false` hides | `"HADİ"` / today | the caption |
| `filters` / `filter` / `onFilterChange` | CameraFilter[] / id | `cameraFilters()` | the looks; `filterChooser={false}` hides the row of live thumbnails |
| `prompts` | string[] / `false` | Pose!, Big smile! … | shown in turn under the countdown |
| `mirror` | boolean | `true` | preview and photos |
| `ring`, `flash`, `countdownAnimation` | | `true`, `true`, `"pop"` | the CountdownOverlay |
| `strip`, `fly`, `develop`, `paper`, `counter` | | `true`, `true`, `"fade"`, `true`, `true` | the strip beside the viewfinder, the flying photo, how the print appears (`"print"` slides out of a slot), the paper look, the "2 / 4" badge |
| `captureButton`, `color` | `true` / `false` / node, colour token | CaptureButton | the start button |
| `retakeButton`, `downloadButton`, `shareButton` | boolean | `true` | after a session; Edit shows with `onEdit` |
| `fileName`, `type`, `quality` | | `"photo-booth.jpg"`, `"image/jpeg"`, 0.92 | the image |
| `kiosk`, `resetAfter` | boolean, seconds | `false`, 30 | |
| `onDone(image, shots)`, `onShot(i, frame)`, `onShare(image)`, `onEdit(file, meta)`, `onReset()` | | | |
| `api` | `(booth) => void` | | `booth.start()`, `booth.reset()` (a hardware button) |
| `motion` | `false` / `"none"` | | nothing flies, develops or flashes |
| `labels` | object | `t` texts | `region`, `start`, `retake`, `download`, `share`, `edit`, `useDemo`, `idle`, `done`, `filters`, `photoOf(i, n)` |
| `class` | class | — | parts: `m-booth-view`, `-feed`, `-hint`, `-badge`, `-off`, `-side`, `-slot`, `-strip`, `-controls`, `-actions`, `-filters`, `-thumb`, `-ghost` |

`drawStrip(canvas, shots, { layout, count, frame, filter, title, date })`, `stripGeometry(layout, n)`, `boothFrame(name)`
and `brandColors(el)` draw the same print without the booth.

```tsx
<PhotoBooth source={stream} shots={3} layout="polaroid" frame="night" countdown={5} kiosk resetAfter={45}
  prompts={["Kocaman gülümse!", "Şimdi komik surat!"]} develop="print" labels={{ start: "Başla" }} />
```

## Accessibility

A region named "Photo booth". Space starts (anywhere on the page in kiosk mode), Escape cancels a session; the start
button is the CaptureButton (Enter / Space). The countdown numbers are announced by the CountdownOverlay's timer, and a
polite live region says "Photo 2 of 4" and "Your photos are ready". The filter row is a radio group. The status of a
blocked or refused camera is a status message with a "Use demo" button. Reduced motion (or `motion={false}`) stops the
flying, developing and flashing.

## Composed of

CaptureButton, CountdownOverlay, Button, ChoicePicker.
