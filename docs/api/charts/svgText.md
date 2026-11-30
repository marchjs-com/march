`svgText` takes the SVG drawing of a chart and returns it as a standalone SVG file's text. A chart on the page gets its
colours, fonts and line styles from CSS classes and theme variables; copy the markup elsewhere and it would lose them.
`svgText` writes the computed paint into each element as plain attributes, so the file looks the same in an image viewer, a
slide or a document.

## When to use

- You want the chart as a vector file or text to save, copy or upload: `svgText`.
- A PNG: **pngBlob** (it calls this first). The CSV of the data: **csvText**. All three with download: **exportChart**.
- The chart toolbar's export button already does this; call it yourself for your own export UI.

## How it works

`root` can be the chart's wrapper element or the `<svg>` itself. It finds the `svg` (`svg.m-chart-svg`, else the first
`svg`); if there is none it returns `""`.

It clones the svg and, for every element, copies these computed properties as attributes: `fill`, `fill-opacity`, `stroke`,
`stroke-width`, `stroke-dasharray`, `stroke-opacity`, `stroke-linecap`, `stroke-linejoin`, `opacity`, `font-family`,
`font-size`, `font-weight`, `visibility`, `text-anchor`, `dominant-baseline`. Elements with `display: none` get a
`display="none"` attribute. CSS variables are already resolved in computed values. The root gets `xmlns`, the on-screen
`width`/`height` and loses its `class`.

Unless `background` is `"transparent"`, a full-size `<rect>` is inserted first. Its colour is `background`, else the
`--m-surface` of `root`, else white. The page itself is not changed.

## Parameters

- `root` — the chart element (wrapper or svg).
- `background` — a CSS colour, or `"transparent"` for none.

## Returns

The SVG as a string (`""` if no svg was found).

## Example

```ts
import { svgText } from "march/charts";

const chart = document.querySelector<HTMLElement>("#revenue")!;
const text = svgText(chart, "transparent");
const blob = new Blob([text], { type: "image/svg+xml" });
const url = URL.createObjectURL(blob); // use as the href of a download link, then revoke it
```

## Common mistakes

- Calling it before the chart has been drawn: nothing to copy, or sizes of 0.
- Expecting HTML parts (legend, tooltip) in the output: only the SVG is exported.
- Custom elements that style themselves with other properties than the ones listed lose that styling.
