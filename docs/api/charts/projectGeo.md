`projectGeo(collection, width?)` turns a GeoJSON `FeatureCollection` (longitudes and latitudes) into the flat SVG shapes
that `ChoroplethMap` draws: one `{ id, name, d, cx, cy }` per feature and a `viewBox` to go with them. A map of
degrees cannot be drawn directly: it first has to be flattened to x / y coordinates. `projectGeo` does the simplest
useful flattening (equirectangular, with longitude scaled by the cosine of the middle latitude so that shapes are not
stretched sideways).

You rarely call it: passing a GeoJSON collection as `ChoroplethMap`'s `shapes` projects it for you. Call it
yourself when you want to project once (at build time or on load) and reuse the result, adjust the shapes (rename,
filter, merge) or use the paths outside the chart.

## Parameters

- `fc` — a GeoJSON `FeatureCollection`. Features with a `Polygon` or `MultiPolygon` geometry are drawn; other
  geometries and features without geometry produce an empty path. Holes are kept.
- `width` — the width of the projected map in output units (default `1000`). The height follows the shape's aspect
  ratio.

## Returns

`{ shapes, viewBox }`:

- `shapes` — one entry per feature, in order. `id` is the feature's `id`, else `properties.id`, `properties.iso_3166_2`,
  `properties.name`, else its index. `name` is `properties.name`, else the id. `d` is the SVG path. `cx` / `cy` is the
  label point, the centre of the largest outer ring (left out when the feature has no area).
- `viewBox` — `[width, height]`, the coordinate box to pass as `viewBox` (coordinates are rounded to two decimals).

An empty collection gives `{ shapes: [], viewBox: [width, width / 2] }`.

## Example

```ts
import { projectGeo, ChoroplethMap } from "march/charts";

const regions = {
  type: "FeatureCollection" as const,
  features: [
    { type: "Feature", id: "north", properties: { name: "North" },
      geometry: { type: "Polygon", coordinates: [[[0, 5], [10, 5], [10, 10], [0, 10], [0, 5]]] } },
    { type: "Feature", id: "south", properties: { name: "South" },
      geometry: { type: "Polygon", coordinates: [[[0, 0], [10, 0], [10, 5], [0, 5], [0, 0]]] } },
  ],
};

// Project once and reuse; the chart would do the same if you passed `regions` as `shapes`
const { shapes, viewBox } = projectGeo(regions, 800);
const map = ChoroplethMap({ shapes, viewBox, data: [{ id: "north", value: 12 }, { id: "south", value: 7 }] });
```

## Common mistakes

- Coordinates in the wrong order: GeoJSON is `[longitude, latitude]`, not `[lat, lon]`.
- Expecting a conic or Mercator look: the projection is equirectangular, fine for a country or region, poor near the poles.
- Using `Point` or `LineString` features: only polygons are drawn.
