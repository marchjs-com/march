`ChoroplethMap` colours the regions of a map by a number: darker provinces have a higher value, regions without data are
hatched. Use it to show unemployment per province, sales per region, votes per district. It ships with a built-in map of
Turkey (81 provinces, or the 7 geographic regions), and it can draw any map you give it as SVG paths or GeoJSON. It
comes with a colour legend, a tooltip, optional labels, zoom and pan, keyboard navigation and a hidden data table.

## When to use

- A value per area on a map: **ChoroplethMap**.
- Values per category without geography: a bar chart, or **Heatmap** for two categorical dimensions.
- Individual points (stores, events) at coordinates: a ScatterChart of longitude / latitude, not a choropleth.
- The map of another country: pass `shapes` (SVG paths or GeoJSON).

## How it works

`ChoroplethMap` runs once and returns an element; every prop accepts a plain value or a signal / function.

- **Shapes.** Without `shapes` the chart draws `map="turkey"` (default) or `"turkey-regions"`. The Turkey data is a
  separate chunk loaded the first time it is needed (a skeleton shows meanwhile), so a page drawing its own `shapes`
  never downloads it. With `shapes` you give `[{ id, name, d, cx?, cy? }]` (`d` is an SVG path, `cx` / `cy` the label
  point) together with `viewBox` (`[width, height]` or `[x, y, width, height]`; default the shapes' bounds), or a GeoJSON
  `FeatureCollection` of Polygon / MultiPolygon features, which is projected for you (see `projectGeo`).
- **Matching rows to regions.** `data` has one row per region. `id` reads which region a row is about (default key
  `"id"`) and `value` reads the number (default `"value"`). A row matches a shape by its id, by plate code (`34`, `"34"`,
  `"034"`) or by name; case, accents, punctuation and the Turkish dotted / dotless i are ignored (`"Istanbul"`,
  `"İstanbul"` and `"istanbul"` are the same; see `regionKey`). Rows that match nothing are ignored; shapes with no
  row use the no-data look. The regional map matches ids like `"marmara"`, `"aegean"`, `"black-sea"` or the Turkish names.
- **Colour.** Values go from `min` to `max` (default: the data's smallest and largest) through the `colorScale`:
  `"sequential"` (default, a faint tint of the accent up to a deep accent), `"diverging"` (two hues around `mid`, for
  values that go above and below a centre), or your own two or three colours (CSS colours or theme tokens such as
  `"brand-blue"`). `colors` with two or more entries also defines the colour stops. Colours are mixed in OKLab, so
  gradients stay even.
- **Bins.** `bins={5}` cuts the domain into 5 equal classes; `bins={[10, 25, 50]}` gives thresholds (four classes). The
  legend then shows the classes as buttons: click one to dim all regions outside it. Without `bins` the legend is a
  gradient bar with min and max.
- **Labels.** `labels` writes the name (`true` or `"name"`), the value (`"value"`) or whatever `(point) => text`
  returns on each region; labels are hidden where the region is too small.
- **Focus and zoom.** `focus={["istanbul", 34]}` fits the view to those regions and glides when it changes. With `zoom`
  (default `true`), Ctrl or ⌘ plus wheel (or a pinch) zooms, dragging pans, the + / − / reset buttons do the same, and
  `+`, `-`, `0` work from the keyboard.
- **Motion.** The first draw colours the regions as a wave from west to east; data changes morph the colours; regions
  that leave fade out (`animate`).
- **Size.** Width fills the container (640 px until measured); height follows the map's aspect ratio unless `height` is set.

## Props

- `data`, `id`, `value` — the data (above). `map`, `shapes`, `viewBox` — the geometry.
- `colorScale`, `colors`, `bins`, `min`, `max`, `mid` — colour. `noData` is the fill of regions without data: a CSS
  colour or token (default a light hatch).
- `labels`, `focus`, `zoom` — as above.
- `format` — value format for tooltip, labels, legend and table (default `"number"`).
- `xLabel` — region column header of the hidden table (default "Region"); `yLabel` — name of the value in tooltip and
  table (default "Value").
- `tooltip` — `true` (default), `false` or `(point) => content`.
- `legend` — shown by default; `false` hides it, `"right"` puts it beside the map.
- `animate`, `title`, `description`, `empty`, `class`, `width`, `height`, `export` — shared chart props.

## Events

- `onSelect(point)` — click on a region, or Enter / Space on the active one. The region stays highlighted until Escape.
  `point` has `index`, `id`, `name`, `value` (or `null`), `label` (formatted value, "—" when empty), `bin` (class index,
  `-1` without data), `datum` (your row) and `shape` (the shape object).

## Example

```tsx
import { ChoroplethMap } from "march/charts";

function Unemployment() {
  let $year = 2024;
  // One row per province: the plate code, the name or the id all work
  const rows = () => [
    { city: "İstanbul", rate: $year === 2024 ? 9.1 : 10.4 },
    { city: "Ankara", rate: 11.2 },
    { city: "İzmir", rate: 13.6 },
    { city: "Diyarbakır", rate: 17.9 },
  ];
  return (
    <div>
      <button on:click={() => ($year = $year === 2024 ? 2023 : 2024)}>Switch year</button>
      <ChoroplethMap
        data={rows} id="city" value="rate" bins={[10, 14]} labels="name"
        format={(v: number) => `${v}%`} yLabel="Unemployment" focus={["istanbul", "ankara", "izmir"]}
        onSelect={(p) => console.log(p.name, p.value)}
        title="Unemployment by province"
      />
    </div>
  );
}
```

## Accessibility and keyboard

The SVG is `role="img"` with `title` and `description` and is focusable. Arrow keys jump to the nearest region in that
direction, Enter or Space selects, Escape clears the active region and the selection, `+` / `-` / `0` zoom. A hidden
table lists every region with its value; the zoom buttons and class buttons have labels.

## Common mistakes

- Rows whose `id` does not match any shape name or code (typos like "Afyon Karahisar"): they are silently ignored, the
  region looks empty. Check with the tooltip, or use plate codes.
- Using absolute counts for areas of very different size: the biggest provinces always look "darker"; map rates or
  per-capita values instead.
- Giving `shapes` without `viewBox` and expecting a fixed projection: the box defaults to the shapes' bounds.
- Forgetting that wheel zoom needs Ctrl / ⌘ (so the page can still scroll).
