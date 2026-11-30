`CandlestickChart` draws a price over time the way traders read it. Every row of data becomes one candle: the body runs
from the opening price to the closing price, the thin wick runs from the lowest to the highest price of the period.
A candle in the "up" colour closed at or above its open; one in the "down" colour closed below it. Optional extras: a
volume pane, moving averages, a line at the last price, a range navigator, drag-to-zoom and a live window that slides as
new rows arrive. It only displays data; it never changes it.

## When to use

- Open / high / low / close data per period (stocks, crypto, FX, any metric with a daily range): **CandlestickChart**.
- Just the trend of a close price: the same component with `type="line"`, or a line chart for general series.
- A tiny trend inside a table cell or a card: **Sparkline**.
- Distribution of many values per group: **BoxPlot**.

## How it works

`CandlestickChart` runs once and returns an element; every prop accepts a plain value or a signal / function. Feed it a
signal that grows (`data={$candles}`) and the chart follows: the new candle grows in from its open price, the others
slide left and the axes glide to the new domain.

- **Rows.** `data` is an array sorted by time (or a signal / function returning one). `x` reads the time (default key
  `"date"`), `open`, `high`, `low` and `close` read the prices (defaults: the same words). A row without a numeric close
  is skipped. A missing open defaults to the close; the high and low are widened if needed so that they always cover the
  open and the close.
- **Time axis.** The chart looks at the `x` values: dates and epoch milliseconds (numbers above about year 1973) give a
  time axis, other numbers a linear axis, anything else the row order (a band). `xType` forces `"time"`, `"linear"` or
  `"band"`. Each candle is keyed by its `x`, so a row keeps its identity when the array is replaced.
- **Types.** `type="candle"` (default) draws bodies and wicks; `"ohlc"` draws bars with a left tick for the open and a
  right tick for the close; `"line"` draws the close price as a line.
- **Volume.** Give `volume` (a key or getter) and a lower pane with volume bars appears under the price pane. It has
  its own format (`volumeFormat`, default `"compact"`, like 1.2K). Toggle it from the legend.
- **Moving averages.** `ma={[20, 50]}` draws the simple moving average of the close over 20 and 50 rows (values must be
  greater than 1). The average is computed over all rows, so zooming or windowing does not change its values.
- **Last price.** A dashed line and a tag at the latest close (`lastPrice`, default `true`); the price axis is on the
  right.
- **Window, zoom, navigator.** `window={120}` (or `{ last: 120 }`, or `{ ms: 3_600_000 }` for the latest hour of a time
  axis) shows only the most recent rows, so a live feed keeps a fixed width. `zoom` (default `true`) lets the user drag
  across the plot to zoom into a range; double click, Escape or the "Reset zoom" button restores it. `navigator`
  (`true`, or a height in px; default 48) adds a small overview under the chart where the visible window can be dragged
  and resized.
- **Sync.** Charts with the same `sync` name share one crosshair, so a price chart and an indicator chart move together.

## Props

- `data`, `x`, `xType`, `open`, `high`, `low`, `close`, `volume` — the data (above).
- `type` — `"candle"` (default), `"ohlc"` or `"line"`.
- `up` / `down` — colours of rising and falling candles: a theme token (`"success"`, `"brand-green"`…), a custom
  property name (`"--x"`) or any CSS colour. Defaults: the theme's good and bad colours.
- `ma`, `lastPrice`, `window`, `navigator`, `zoom`, `sync` — described above.
- `marks` — reference marks: a price line `{ y: 150 }`, a band `{ y: [140, 160] }`, a date line `{ x: "2025-03-01" }`, or a
  note on a point `{ at: [x, y], label: "Earnings" }`.
- `grid` — `true` (default, horizontal lines), `false` or `"both"`.
- `format` — price format (a pipe name, `[pipe, ...args]` or a function; default `"number"`). `xFormat` — time labels
  (default chosen from the visible span).
- `labels` — texts for the tooltip rows and table headers: `{ open, high, low, close, volume, change }`.
- `xLabel` — header of the time column in the hidden table (default "Date").
- `tooltip` — `true` (default), `false` or `(point) => content`. The default shows open, high, low, close, the change and
  the volume. "Change" is the close against the previous candle's close (against its own open for the first one).
- `legend` — shown by default when there are moving averages or volume; `false` hides it. Items hide their series.
- `animate`, `title`, `description`, `empty`, `class`, `colors`, `width` (container width), `height` (default 320),
  `export` — shared chart props.

## Events

- `onSelect(point)` — click on a candle, or Enter / Space on the focused chart. `point` has `index`, `datum` (your row),
  `x` (a `Date` on a time axis), `label` (formatted time), `open`, `high`, `low`, `close`, `volume` (or `null`),
  `change` (a fraction, 0.02 = +2 %) and `up`.

## Example

```tsx
import { CandlestickChart } from "march/charts";

function Price() {
  // The newest candle is appended; the chart slides and keeps the last 90
  let $candles = [
    { date: "2025-03-03", open: 101, high: 106, low: 99, close: 104, vol: 1_200_000 },
    { date: "2025-03-04", open: 104, high: 105, low: 98, close: 99, vol: 2_100_000 },
    { date: "2025-03-05", open: 99, high: 103, low: 97, close: 102, vol: 1_700_000 },
  ];
  const push = (c: (typeof $candles)[number]) => { $candles = [...$candles, c]; };
  return (
    <div>
      <button on:click={() => push({ date: "2025-03-06", open: 102, high: 110, low: 101, close: 109, vol: 2_600_000 })}>
        Next day
      </button>
      <CandlestickChart
        data={$candles} x="date" volume="vol" ma={[2]} window={90} navigator
        format={["number", 2]} height={360} title="ACME daily"
        marks={[{ y: 100, label: "Support", color: "danger" }]}
        onSelect={(p) => console.log(p.label, p.close, p.change)}
      />
    </div>
  );
}
```

## Accessibility and keyboard

The SVG is `role="img"` with your `title` / `description` and is focusable. Arrow keys, Home / End and PageUp / PageDown
move the active candle (the tooltip and crosshair follow), Enter or Space selects it, Escape resets the zoom and hides
the tooltip. A visually hidden table lists time, open, high, low, close and (with volume) the volume of every row.

## Common mistakes

- Unsorted rows: the chart assumes ascending time order; the line, windows and navigator depend on it.
- Date strings that are not ISO (`"03/04/25"`): only `YYYY-MM-DD…` strings, `Date` objects and epoch numbers are
  recognised as time; anything else falls back to row order (a band axis). Use ISO strings.
- Expecting `ma` to restart at the window: it is computed from the first row of `data`.
- Relying on colour alone: rising and falling candles differ mainly by colour, so for colour-blind users pick a
  distinguishable `up` / `down` pair, or use `type="ohlc"` and the tooltip's Change row.
