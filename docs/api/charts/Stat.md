`Stat` is the number box of a dashboard: a label ("Monthly income"), one big formatted value, and how that value changed
since the last period, shown as an arrow with a percentage. It answers "how are we doing, and are we better or worse
than before?" at a glance. It can also draw a small trend line under the value. It is a plain `<div>` made of a
`StatTile` (label over value) and, when you ask for it, a `Sparkline`; it needs no axes, legend or data table.

## When to use

- One headline number with its change (revenue, sign-ups, latency): **Stat**.
- A tile with only a label and a value, no change and no trend: the simpler **StatTile** from `march/data`.
- A trend you want to read in detail (axes, a tooltip per point, several series): **LineChart** or **AreaChart**.
- Progress toward a target (0 to 100 %): **Progress** or a gauge, not a delta.

## How it works

`Stat` runs once and returns its element. Every prop accepts a plain value, a signal or a getter (`value={$income}`),
and only the text, arrow or line that depends on it updates.

- **The delta.** If you give `delta` (a fraction: `0.12` means +12 %), it is used as it is. Otherwise, when `value` and
  `previous` are both numbers, it is computed as `(value - previous) / |previous|`. A zero or missing `previous` gives
  no delta, and then no arrow is drawn. Numbers are read tolerantly: `""`, `null` and text that is not a number count
  as missing.
- **The arrow and the colour.** The arrow points up for a positive delta, down for a negative one and sideways for
  zero. By default an increase is "good" (green) and a decrease is "bad" (red); `invert` swaps that for numbers where
  lower is better (cost, wait time, error rate). A zero change is neutral. The sign is written in the text too, so
  colour is never the only signal.
- **Formatting.** `format` formats the value, `deltaFormat` formats the absolute size of the change. Both take a pipe
  name (`"compact"`), `[pipe, ...args]` (`["money", "USD"]`) or a function `(v) => string`. Defaults: `"number"` and
  `["percent", 1]`.
- **Motion.** A numeric value counts from what is shown to its new number, formatted on every frame and rounded to the
  decimals of the target, so you never see "1 234.5671" on the way. The first value counts up from 0 unless you pass
  `animate={{ enter: false }}`. The arrow turns smoothly between directions. `animate={false}` shows every change at
  once; reduced motion does the same.
- **No value.** When `value` is `null` or `undefined` the box shows `empty` (default "—") and nothing counts.

## Props

- `label` — the text over the value.
- `value` — the number (or any text) to show. Numbers are formatted with `format` and counted on change; other values
  are passed through `format` as they are.
- `previous` — the earlier value; used to compute the delta when `delta` is not given.
- `delta` — the change as a fraction, `0.068` for +6.8 %. Wins over `previous`.
- `format` / `deltaFormat` — see above.
- `invert` — `true` when a decrease is good.
- `hint` — a short text after the change, such as "vs last week". Shown only together with a delta.
- `empty` — what to show when there is no value (default "—").
- `spark` / `sparkY` — the rows of the trend line and the key or getter of each row's number. `spark` accepts an array,
  a signal or a getter; `spark={$days}` with `sparkY="orders"` draws one point per row.
- `icon` — an icon object from `march/icons`, drawn next to the label.
- `animate` — `true` (default, a spring), `false`, an easing name or `{ duration, easing, delay, enter, update }`. It is
  also passed to the sparkline.
- `class` — extra classes on the root (`m-stat`).

## Example

```tsx
import { Stat } from "march/charts";
import { wallet } from "march/icons";

function Kpis(props: { income: number; lastMonth: number; days: { day: string; income: number }[]; wait: number }) {
  return <div class="kpis">
    {/* delta is computed from `previous`; the sparkline reads the `income` key of each row */}
    <Stat icon={wallet} label="Monthly income" value={props.income} previous={props.lastMonth}
      format={["money", "USD"]} spark={props.days} sparkY="income" hint="vs last month" />
    {/* the delta is given directly, as a fraction */}
    <Stat label="Orders" value={1284} delta={0.068} />
    {/* lower is better: a decrease is shown in the good colour */}
    <Stat label="Average wait" value={props.wait} delta={-0.12} invert format={(v) => `${v} min`} />
  </div>;
}
```

## Accessibility and keyboard

A Stat is not interactive, so it has no keyboard behaviour. The arrow is decoration (`aria-hidden`); screen readers
hear "Up", "Down" or "No change" from a hidden text before the change. The sparkline is an image named after the label,
with a summary of its values.

## Common mistakes

- Passing a percentage as a whole number: `delta={12}` is +1200 %. A delta is a fraction, `0.12`.
- Forgetting `invert` on costs: a falling cost would show a red down arrow.
- Using `previous={0}` and expecting an arrow: dividing by zero is skipped, so there is no delta. Give `delta` yourself.
- Reading the signal once (`value={$n.peek()}`): the box would never update; pass `$n`.
