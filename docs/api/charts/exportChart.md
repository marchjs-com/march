`exportChart` exports a chart as PNG, SVG or CSV in one call and saves the file in the browser. It is the function behind
the export menu of a chart's toolbar; call it directly when you build your own "Download" button.

## When to use

- A button or menu item that downloads the chart: `exportChart`.
- You need the bytes or text without saving (to upload, preview or copy): the same call with `download: false`, or the
  specific helpers **svgText**, **csvText**, **pngBlob**.
- You only want users to be able to export a chart: set the chart's own export prop and use its toolbar.

## How it works

`format` chooses the helper: `"png"` → `pngBlob(root, scale, background)`, `"svg"` → `svgText(root, background)`,
`"csv"` → `csvText(root)`. Unless `download` is `false` it then saves a file named `<filename>.<format>` with the matching
MIME type through a temporary link and an object URL (nothing stays in the page). It always returns what it built, so you
can use the result even after saving.

The returned promise rejects when PNG creation fails (see `pngBlob`). SVG and CSV problems do not throw; a chart without an
svg or table yields an empty string and an empty file.

## Parameters

- `root` — the chart wrapper or svg (CSV needs the wrapper, since the data table sits next to the svg).
- `format` — `"png"`, `"svg"` or `"csv"`.
- `o` — options:
  - `filename` — name without extension (default `"chart"`).
  - `scale` — PNG pixel ratio (default 2).
  - `background` — PNG / SVG background; default the surface colour, `"transparent"` for none.
  - `download` — `false` to build and return without saving.

## Returns

`Promise<Blob | string>`: a `Blob` for `"png"`, text for `"svg"` and `"csv"`.

## Example

```tsx
import { Button } from "march/ui";
import { exportChart } from "march/charts";

export function ExportBar(props: { chart: () => HTMLElement | null }) {
  const save = (format: "png" | "svg" | "csv") => {
    const el = props.chart();
    if (el) void exportChart(el, format, { filename: "revenue-2026", scale: 3 });
  };
  return (
    <div>
      <Button on:click={() => save("png")}>PNG</Button>
      <Button on:click={() => save("svg")}>SVG</Button>
      <Button on:click={() => save("csv")}>CSV</Button>
    </div>
  );
}
```

## Common mistakes

- Passing the svg for `"csv"`: the data table is not inside it.
- Ignoring the rejected promise of `"png"` (often a CSP without `img-src blob:`).
- Expecting the file extension to come from `filename`: it is appended for you, do not include it.
