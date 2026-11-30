`loadTurkey()` downloads the built-in map of Turkey and returns it as a promise. The map (81 provinces as SVG paths) lives in its own chunk so that pages which never draw Turkey do not pay for it.
`ChoroplethMap` calls `loadTurkey` itself the first time it needs the built-in map, shows a skeleton until it arrives,
and then draws it. You call it yourself only when you want the province list in your own code, or want the map ready before
the chart appears.

## Returns

A `Promise` of the module that holds:

- `TURKEY` — an array of 81 provinces: `{ id, code, name, d, cx, cy }`, where `id` is like `"tr34"`, `code` is the
  plate code (1–81), `name` the Turkish name, `d` the SVG path and `cx` / `cy` the label point.
- `TURKEY_VIEWBOX` — `[1000, 423]`, the coordinate box of those paths.

The import happens once; every later call returns the same promise, so calling it again is free.

## Example

```ts
import { loadTurkey, ChoroplethMap } from "march/charts";

// Warm the chunk while the page is idle, so the map appears without a skeleton
requestIdleCallback(() => { void loadTurkey(); });

// Build sample data for every province, using the loaded list
async function sample() {
  const { TURKEY } = await loadTurkey();
  const rows = TURKEY.map((p) => ({ id: p.code, value: p.code % 10 }));
  document.body.append(ChoroplethMap({ data: rows, title: "Sample" }));
}
void sample();
```

## Common mistakes

- Awaiting it before drawing: `ChoroplethMap` does not need that; it handles the loading itself.
- Calling it for a page that passes its own `shapes`: that downloads the Turkey chunk for nothing.
- Treating `TURKEY` as GeoJSON: it is already projected into 1000 x 423 units with SVG path strings.
