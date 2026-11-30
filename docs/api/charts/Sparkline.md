`Sparkline` is a tiny chart that fits in a line of text, a table cell or a card: just the shape of a series of numbers,
with no axes, grid, legend or tooltip. It answers "is it going up or down, and how steadily?" at a glance, for
dozens of rows at once (stock prices in a watchlist, daily signups in a dashboard tile, response times per server). It
has three variants: a trend line, tiny columns, and a win / loss strip.

## When to use

- A compact trend next to a number or in each row of a table: **Sparkline**.
- A trend that must be read precisely (axes, values on hover, several series): a full line chart.
- A single percentage: **ProgressRing**; a metric against a target: **BulletChart**.
- Many values of one category as a spread: **BoxPlot**.

## How it works

`Sparkline` runs once and returns an `<svg>`; `data` and every other prop accept a plain value or a signal / function, so
`data={$series}` keeps the picture in step with the data.

- **Data.** `data` is an array of numbers (`[3, 5, 4, 8]`) or of objects with `y` choosing the number (a key or a getter:
  `y="price"`). Entries that are not numbers (`null`, `undefined`, text) leave a gap in the column and win / loss variants;
  in a line, the line skips them and joins the points on either side. An empty series shows nothing and the accessible text "No data" (`empty` changes it).
- **Variants.** `variant="line"` (default) draws the line with a marker on the last point (`dot`, default `true`) and, with
  `area`, a filled area under it. `"bar"` draws one tiny column per value, upwards for positive and downwards for negative
  values from a zero baseline (bars always include 0 in their range). `"winloss"` ignores the sizes: a block up for
  every positive value, a block down for every negative one and a short tick for 0: for results (won / lost) or
  up / down days.
- **Range.** A line fits the lowest and highest value into the height with a small margin, so even a flat series
  with tiny changes looks lively; give `zero` to include 0 and show the change honestly relative to zero. A series with all
  equal values is drawn as a flat line in the middle.
- **Many points.** If there are more than twice as many values as pixels of width, the line is downsampled with a
  shape-preserving algorithm (LTTB), so peaks and dips survive.
- **Size.** `width` (default 120) and `height` (default 32) are numbers in px, or a CSS length (`"100%"`) that sizes the
  element. The svg uses `preserveAspectRatio="none"` and a non-scaling stroke, so when the element is stretched the
  drawing stretches with it and the line keeps its thickness.
- **Colour.** The first colour of the palette (`color` picks another slot, 0-based) or `colors[0]` for your own colour. The
  line, area, bars and marker use the series colour (negative bars are a little fainter). In win / loss, wins use the
  theme's good colour, losses its bad colour and ties a muted one.
- **Motion.** The line rises from its baseline on first draw, morphs to new data, slides left when you append a value or the
  window moves on (a live feed), and bars grow in and shrink away (`animate`; `false` for none).

## Props

- `data`, `y` — the data.
- `variant` — `"line"` (default), `"bar"` or `"winloss"`.
- `width`, `height` — size in px, or a CSS length such as `"100%"` (default 120 and 32).
- `zero` — include 0 in the value range of a line (bars always do).
- `area`, `dot` — fill under the line; marker on the last point.
- `color`, `colors` — colour.
- `format` — number format used in the accessible summary.
- `title` — accessible name, read before the summary.
- `empty` — accessible text when there is no data (default "No data", translated).
- `animate` — `true` (default), `false`, an easing name or an options object.

## Events

None. A sparkline is decorative-plus-summary: it has no hover, click or keyboard behaviour. If you need to inspect values,
put it in a button / link, or use a full chart.

## Example

```tsx
import { Sparkline } from "march/charts";

function Watchlist() {
  let $prices = [101, 103, 102, 108, 107, 112, 111];
  const tick = () => { $prices = [...$prices.slice(1), $prices[$prices.length - 1] + (Math.random() * 6 - 3)]; };
  const results = [1, 1, -1, 1, 0, -1, 1, 1];
  return (
    <table>
      <tbody>
        <tr>
          <td>ACME</td>
          <td><Sparkline data={$prices} area width={140} height={36} title="ACME price" format={["number", 1]} /></td>
          <td><button on:click={tick}>Tick</button></td>
        </tr>
        <tr>
          <td>Sales by day</td>
          <td><Sparkline data={[4, 7, 3, 9, 6, 8, 5]} variant="bar" /></td>
        </tr>
        <tr>
          <td>Last 8 matches</td>
          <td><Sparkline data={results} variant="winloss" title="Match results" /></td>
        </tr>
      </tbody>
    </table>
  );
}
```

## Accessibility and keyboard

The `<svg>` is `role="img"` with an `aria-label` made of the `title` and a summary: for lines and bars "N values, from
first to last, min, max" (translated; numbers formatted with `format`), for win / loss "N wins, M losses". It is not focusable
and has no interactions, so screen reader users get the summary and sighted users the shape. Give every sparkline a
`title`, and show the current number next to it, because a sparkline without a value is not enough on its own.

## Common mistakes

- Comparing two sparklines by height: each fits its own range (unless you give `zero`), so equal-looking lines can mean very different amounts.
- Expecting the data to be sorted by `y` or by time: points are drawn in array order, evenly spaced.
- Forgetting `title`: the label would be only a number summary without saying what it measures.
