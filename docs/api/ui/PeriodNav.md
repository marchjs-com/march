`PeriodNav` is the small "previous · today · next" control that steps a calendar-like view through time: the arrows
above a month grid, the bar of a week scheduler, the switcher of a monthly report. It does not know what a period is
(a day, a week, a quarter); it only draws the buttons and calls your functions, so you decide what "previous" means.
Without a title the three buttons sit joined together; with a `title` the name of the period ("November 2026") sits
between the arrows and the Today button moves after the next arrow.

## When to use

- Stepping a date range backwards and forwards, optionally back to now: **PeriodNav**.
- Picking a date: **DatePicker** / **Calendar** (Calendar already uses PeriodNav for its month row).
- A full week or day schedule: **Scheduler**, which draws its own PeriodNav.
- Moving through numbered pages of results: **Pagination**.

## How it works

PeriodNav runs once and returns a `ButtonGroup` (`role="group"`) holding two `IconButton` arrows and, when you pass
`onToday`, a `Button` for "Today". It keeps no state: the period lives in your signal, and the title you pass
displays it.

- **Order.** Without a title: previous, today, next, joined into one control (`attached` defaults to `true`). With a
  title: previous, title, next, today, as separate buttons (`attached` defaults to `false`).
- **Right-to-left.** In RTL text (`dir()` of the app, or the `rtl` prop) the built-in chevrons swap so that
  "previous" still points backwards in the reading direction. Your own `prevIcon` / `nextIcon` are drawn as given.
- **Limits.** `prevDisabled` / `nextDisabled` (values or accessors) disable an arrow at the first or last period.
- **Texts.** Every text comes from `labels` (each a string or an accessor) and falls back to translated defaults:
  "Period", "Previous", "Today", "Next". The `today` prop replaces the Today button's content or, with `false`,
  removes the button.
- **Hosts.** `partClass` adds a class to one part (`prev`, `next`, `today`, `title`), for a component that keeps its
  own class names while using PeriodNav inside.

## Props

- `onPrev`, `onNext` — `() => void`, called by the arrows. Required.
- `onToday` — called by the Today button; the button exists only when this is given.
- `today` — `false` removes the Today button; a text, node or `() => node` becomes its content.
- `title` (or `children`) — the name of the period between the arrows: text, a node or an accessor.
- `labels` — `{ group?, previous?, today?, next? }`: the group's name, the arrows' accessible names, the Today text.
- `prevIcon`, `nextIcon` — content of the arrows instead of the chevrons (an icon, text or node).
- `arrows` — `false` removes both arrows (the title and Today stay).
- `prevDisabled`, `nextDisabled` — disable an arrow (boolean or accessor). Default `false`.
- `rtl` — force the arrow direction; default is the app's direction.
- `attached` — join the buttons into one control. Default: `true` without a title, `false` with one.
- `size` — size of the arrows: `"sm"` or `"md"` (default).
- `partClass` — `{ prev?, next?, today?, title? }` extra classes on the parts.
- `class` — extra class on the group. The accent colour comes from `m:color`.

## Example

```tsx
import { PeriodNav } from "march/ui";

function MonthHeader(props: { min: Date }) {
  let $month = new Date(2026, 10, 1);
  const shift = (n: number) => { $month = new Date($month.getFullYear(), $month.getMonth() + n, 1); };
  const name = () => $month.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  return <PeriodNav
    title={<h2 aria-live="polite">{name()}</h2>}   // a live heading announces the new month
    onPrev={() => shift(-1)}
    onNext={() => shift(1)}
    onToday={() => { const now = new Date(); $month = new Date(now.getFullYear(), now.getMonth(), 1); }}
    today="This month"
    prevDisabled={$month <= props.min}           // stop at the first month with data
    labels={{ group: "Month", previous: "Previous month", next: "Next month" }}
  />;
}
```

## Accessibility and keyboard

A `group` named "Period" (or `labels.group`). The arrows are icon buttons with accessible names ("Previous" / "Next"
or yours), the Today button is a text button; all are native buttons in the Tab order and work with Enter and Space,
and a disabled arrow is skipped. The title is plain content: if the change of period should be announced, make the
title a live region (as in the example) — Calendar does this. In right-to-left text the chevrons point the other
way, while "previous" stays first in reading order.

## Common mistakes

- Passing `today="Today"` without `onToday`: the button only exists when `onToday` is given.
- Expecting PeriodNav to compute dates: it only calls `onPrev` / `onNext`; you shift the period.
- Using arrow glyphs as `prevIcon` / `nextIcon` and expecting them to flip in RTL: own icons are not swapped. Pass an
  `rtl`-aware choice yourself, or keep the default chevrons.
- Putting the period name in `labels`: the visible name goes in `title`; `labels` are the buttons' names.
