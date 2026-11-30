`StatsBand` is a row of big numbers that prove a point: "12k teams", "99.9 % uptime", "4.8 average rating". Each figure
has a label and an optional note. When the band scrolls into view the numbers count up from zero, which draws the eye
to them. It can be plain, divided by thin lines (default), or shown as cards.

## When to use

- Social proof or key facts, four at most per row: **StatsBand**.
- One animated number inside your own layout: **Counter** (StatsBand is Counter plus the row).
- Price figures with a period switch: **Pricing**.
- A dashboard tile with a trend and live data: **StatTile** (StatsBand uses it for each item).

## How it works

It renders a description list (`<dl>`) that enters with Reveal (each item rises, one after another). Each item is a
`StatTile` whose term is the label and whose value is a `Counter`.

- **Counting.** `mode` is `"count"` (default; counts up when the band is first seen), `"roll"` (an odometer: digits roll)
  or `"none"` (the final number is written at once, no motion). `duration` (ms; the Counter's own default 1600 for count)
  and `easing` (a motion easing name such as `"in-out"`; default `"expo"`) shape the count.
- **Live values.** `value` can be a number or an accessor. When an accessor changes, the figure counts to the new value
  (from 0 the first time).
- **Formatting.** Each item can set `format` (any `Intl.NumberFormat` options, e.g. `{ notation: "compact" }` for "12K"
  or a currency), `decimals`, and `prefix` / `suffix` (text or node, e.g. `"%"`, `"+"`). Numbers use the active locale.
- **Look.** `variant` is `"plain"`, `"divided"` (default) or `"cards"`. A `note` is a small hint line under the label.
- **Reduced motion.** Figures show their final value at once.

## Props

- `items` — array of `{ value, label, note?, format?, decimals?, prefix?, suffix? }`. `value` is a number or `() => number`.
- `variant` — `"plain"` · `"divided"` · `"cards"`.
- `mode` — `"count"` · `"roll"` · `"none"`.
- `duration`, `easing` — shared by all figures.
- `reveal` — Reveal options, or `false` for no entrance (the figures still count).
- `class` — extra class on the list.

## Example

```tsx
import { StatsBand, SiteSection } from "march/landing";

function Proof() {
  let $teams = 12000;
  return <SiteSection tone="muted" title="Trusted by teams everywhere">
    <StatsBand
      variant="cards"
      items={[
        { value: () => $teams, label: "teams", note: "and growing", format: { notation: "compact" }, suffix: "+" },
        { value: 99.9, decimals: 1, suffix: "%", label: "uptime" },
        { value: 4.8, decimals: 1, label: "average rating", prefix: "★ " },
      ]}
    />
  </SiteSection>;
}
```

## Accessibility and keyboard

It is a `<dl>` where each label is a term and each figure its description, so assistive technology reads "teams: 12K".
The counting animation does not change the semantic value during the count for the label pairing. Nothing in the band is
interactive.

## Common mistakes

- Using a text value like `"12k"`: pass the number and format it (`notation: "compact"`), so counting works.
- Putting `%` in `format` as text: use `suffix: "%"` or `format: { style: "percent" }` (which expects 0.5 for 50 %).
- Many figures in one row: they wrap; keep it to about four.
- Setting `reveal={false}` and expecting no animation at all: the numbers still count; use `mode="none"` for that.
