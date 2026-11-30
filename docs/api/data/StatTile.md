`StatTile` shows one figure with what it counts: "128 · Posts", "1.2k · Followers", "$4,250 · This month". It is the
tile behind a profile's numbers, one item of a stats row, or the summary figure above a list. The value can be plain
text or a node (a `Counter` that rolls to a new number), a small hint line can sit under it, and the same tile becomes
a button (`onClick`) or a link (`href`) when people should be able to open what it counts.

## When to use

- A figure and its label, read at a glance: **StatTile**.
- A KPI box with a change against the previous period and a sparkline: **Stat** from `march/charts` (it draws its
  value and label with StatTile).
- A row of large landing-page numbers that count up when they scroll into view: **StatsBand** from `march/landing`.
- Many label / value facts about one record: **KeyValue** (its rows are StatTiles in a text style).
- A level against a maximum: **Progress** or **LevelMeter**.

## How it works

`StatTile` runs once and chooses its element: `href` → a link (the router's `Link` when the app has one, else `<a>`);
`onClick` → a `<button type="button">`; otherwise a `<div>`. Inside are up to three parts, each only when given:
`.m-stat-tile-value`, `.m-stat-tile-label` and `.m-stat-tile-hint`.

- `value`, `label` and `hint` accept accessors; each part updates by itself (`value={$followers}` changes only the
  number's text). The look props (`align`, `size`, `variant`, `order`, `disabled`) are reactive too.
- The visual order is set with CSS `order`, so the DOM order stays meaningful: value, label, hint (with `term`: label
  first, as a definition list needs). `order="label"` only moves the label above the value on screen.
- `term` renders `<dt>` (label) and `<dd>` (value and hint) for use inside a `<dl>`; it is ignored for a button or a
  link. `hintIn="value"` puts the hint inside the value element, giving one `<dd>` per term.
- `emphasis="text"` turns the heavy number into body text that wraps (used by KeyValue for details).
- With `m:color` on the tile, the value is drawn in that colour.
- A disabled link loses its `href` and gets `aria-disabled="true"`; a disabled button is natively disabled. Both are
  dimmed and do not react to the pointer.
- Unknown attributes (`data-*`, `aria-*`, `title`, `id`, listeners) go to the root element.

## Props

- `value` — the figure: text, a number, a node (`<Counter value={$n} mode="roll" />`) or an accessor.
- `label` — what it counts ("Followers"). Cut with an ellipsis when too long, except with `emphasis="text"`.
- `hint` — a small line under them ("last 30 days").
- `align` — `"start"`, `"center"` (default) or `"end"`.
- `size` — `"sm"`, `"md"` (default), `"lg"`, `"xl"`: the value's font size grows; the label follows from `lg`.
- `variant` — `"plain"` (default, no box), `"tile"` (a soft background) or `"card"` (border and surface).
- `order` — which line comes first on screen: `"value"` (default) or `"label"`.
- `onClick` — makes the tile a button. `href` — makes it a link.
- `disabled` — a button or link tile cannot be used: dimmed and not clickable.
- `term` — render `<dt>` / `<dd>` inside a `<dl>` parent. Default `false`. Not reactive.
- `hintIn` — `"tile"` (default: the hint is its own last line) or `"value"` (inside the value element).
- `emphasis` — `"figure"` (default: a heavy number) or `"text"` (body text that wraps).
- `partClass` — `{ value?, label?, hint? }`: an extra class on a part, for a host component that keeps its own class
  names.
- `class` — extra classes on the tile.

## Events

`onClick(event)` turns the tile into a button and receives the `MouseEvent`; Enter and Space trigger it too. On a link
tile, `onClick` is attached to the link as an ordinary click listener.

## Example

```tsx
import { StatTile } from "march/data";
import { Counter } from "march/landing";

function ProfileNumbers(props: { posts: number; followers: number; openFollowers: () => void }) {
  return <div class="profile-stats">
    <StatTile value={props.posts} label="Posts" />
    {/* the number rolls digit by digit when it changes; the tile is a button */}
    <StatTile value={<Counter value={props.followers} mode="roll" />} label="Followers"
      variant="tile" onClick={props.openFollowers} />
    <StatTile value="12" label="Events" href="/events" />
  </div>;
}

function MonthSummary(props: { revenue: string }) {
  // a bigger, left-aligned figure with a hint, coloured with the success token
  return <StatTile value={props.revenue} label="This month" hint="12% more than last month"
    align="start" size="lg" variant="card" m:color="success" />;
}
```

## Accessibility and keyboard

A static tile is plain text read in DOM order: value, label, hint (with `term`, the label is the term and the value its
description). A clickable tile is a real `<button>` or `<a>` whose accessible name is its text ("128 Posts"), with a
focus ring on keyboard focus; `disabled` removes it from use. If the value is only a symbol or an icon, give the tile
an `aria-label` that says the full figure.

## Common mistakes

- Using StatTile for a KPI with a trend arrow: that is `Stat` from `march/charts`.
- Putting a `<button>` inside `value` of a clickable tile: a button inside a button is invalid. Make the tile itself
  the button with `onClick`.
- Expecting `term` to work on a button or link tile: it is ignored there; a clickable tile cannot be a `<dt>`.
- Formatting the figure at the top of the component (`const text = format($n)`): that line runs once and the tile
  never updates. Write the expression in JSX (`value={format($n)}`) or pass an accessor.
- Writing long sentences in `label`: it is cut to one line. Use `hint` for the explanation.
