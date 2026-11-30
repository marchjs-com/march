`pngBlob` renders a chart to a PNG image and resolves with the image as a `Blob`. It draws the chart's standalone SVG (see
`svgText`) onto a canvas at a higher pixel ratio, so the picture is sharp on retina screens and in print.

## When to use

- A raster image of a chart to download, put on the clipboard or upload: `pngBlob`.
- Vector output or a CSV: **svgText**, **csvText**. Everything with saving: **exportChart**.

## How it works

1. It builds the SVG text with `svgText(root, background)`.
2. It loads that as an image through an object URL (`blob:`), so a page with a strict Content Security Policy must allow
   `img-src blob:`.
3. When the image has loaded it creates a canvas of `width × scale` by `height × scale` (640 × 240 if the image reports no
   size), draws it and encodes PNG.

The promise rejects with an `Error` if the canvas has no 2D context ("canvas 2d unavailable"), the image cannot be loaded
("the chart could not be drawn as an image", usually a blocked `blob:` or invalid SVG) or PNG encoding fails. The object URL
is always revoked.

## Parameters

- `root` — the chart element (wrapper or svg).
- `scale` — pixel ratio, default 2 (a 600 px chart becomes 1200 px).
- `background` — CSS colour or `"transparent"`; default the surface colour of the chart.

## Returns

`Promise<Blob>` with type `image/png`.

## Example

```ts
import { pngBlob } from "march/charts";

async function copyChart(el: HTMLElement) {
  try {
    const blob = await pngBlob(el, 3, "transparent");
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
  } catch (err) {
    console.warn("Could not export the chart", err); // e.g. CSP without img-src blob:
  }
}
```

## Common mistakes

- Forgetting `img-src blob:` in the CSP: the promise rejects.
- Using a very large `scale` on a big chart: the canvas can exceed browser limits.
- Not catching the rejection.
