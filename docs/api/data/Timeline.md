`Timeline` shows events in order, one under the other, joined by a vertical line: an order's history ("Placed",
"Paid", "Shipped"), an activity log, release notes, the steps of an incident. Each entry can have a time, a title, a
body, a coloured dot (or an icon in the dot), and the component formats real dates for the reader's locale while
leaving free text ("Today 09:12") as it is.

## When to use

- Things that happened (or will happen) in sequence, read top to bottom: **Timeline**.
- Steps of a process the user is going through right now (with a current step): **Steps** / **Stepper**.
- Tasks with start and end dates on a calendar axis: **Gantt**.
- A live feed of many items with infinite scroll: **Feed** or **VirtualList**.

## How it works

`Timeline` runs once and returns an `<ol class="m-timeline">`. The entries are a live block: when `items` (a signal or
accessor) changes, all entries are drawn again. Inside an entry, `time` and `title` may be accessors and update on
their own.

- Each entry is an `<li class="m-tl-item">` with the connecting line (`.m-tl-line`, an element of its own, from this
  entry down to the next; none after the last), the dot, and a main column with time, title and body.
- The dot is a hollow `StatusDot` coloured by `tone` (`primary`, `info`, `success`, `warn`, `danger`; anything else is
  neutral) or by `color` (a theme colour token, which wins over `tone`). `icon` is drawn inside the dot. The entry also
  gets a `m-tl-<tone>` class for your own styling.
- The time is a `<time>` element. A `Date`, a number or an ISO date string (starting `YYYY-MM-DD`) is formatted with
  the `datetime` pipe (short date and time in the current locale) and gets a machine-readable `datetime` attribute.
  Numbers below 10¹¹ are read as epoch seconds, larger ones as milliseconds. Any other string is text and is shown as given.
- `body` is a node, text, or a function with no parameters that is called to build the body when the entry is drawn.

## Props

- `items` — the entries: an array, signal or accessor of `{ time?, title?, body?, tone?, color?, icon?, class? }`.
  `null` draws an empty list.
  - `time` — a `Date`, epoch seconds / ms, an ISO string, or text; may be an accessor.
  - `title` — text or a node; may be an accessor.
  - `body` — the details under the title: text, a node or `() => node`.
  - `tone` — the dot colour family. `color` — a theme colour token for the dot; wins over `tone`.
  - `icon` — an icon from `march/icons` (or a node) inside the dot.
  - `class` — an extra class on this entry's `<li>` (a state you style yourself, like `is-current`).
- `dot` — `true` (default) the StatusDot, `false` no dot, or `(item, index) => node` your own mark (a step number,
  an avatar).
- `line` — the connecting line. Default `true`; `false` removes it.
- `formatTime` — `(value) => node`: your own text for every `time` value (a relative time, a fixed format). It
  replaces the built-in formatting entirely.
- `class` — extra classes on the `<ol>`.

## Example

```tsx
import { Timeline } from "march/data";
import { check, truck } from "march/icons";
import { applyPipe } from "march";

type OrderEvent = { at: number; label: string; note?: string; kind: "info" | "success" | "warn" };

function OrderHistory(props: { events: OrderEvent[] }) {
  return <Timeline
    items={props.events.map((e) => ({
      time: e.at,                       // epoch ms: formatted for the reader's locale
      title: e.label,
      body: e.note,
      tone: e.kind,
      icon: e.kind === "success" ? check : e.label === "Shipped" ? truck : undefined,
    }))}
  />;
}

// numbered steps instead of dots, no line, relative times ("3 hours ago")
<Timeline line={false} dot={(_item, i) => <b>{i + 1}</b>} formatTime={(v) => applyPipe("relative", v)}
  items={[{ time: Date.now() - 3 * 3600_000, title: "Ticket opened" }, { time: Date.now(), title: "Answered" }]} />
```

## Accessibility and keyboard

The list is an `<ol>`, so screen readers announce it as an ordered list with its item count. Dots and the line are
decorative (`aria-hidden`). Dates are `<time datetime="…">` with an ISO value. Nothing is focusable unless your bodies
contain links or buttons. Colour alone should not carry meaning: write "Payment failed" in the title, not only a red
dot. The line uses logical properties and sits on the right in right-to-left text.

## Common mistakes

- Expecting a date written as free text to be formatted: only ISO strings (`"2026-01-05T09:12"`) count as dates, so
  `"Jan 5, 2026"` is shown as typed, just like `"Step 1"` or `"2026"`. Pass a `Date`, epoch number or ISO string, or your own
  `formatTime`.
- Passing epoch seconds where you meant milliseconds or the reverse: numbers below 10¹¹ count as seconds.
- Reading signals inside a `body` function and expecting only that body to update: it is called while the whole list is
  drawn, so put live values in JSX inside the body (`body: <span>{$status}</span>`) instead.
- Expecting `tone="danger"` to restyle the whole entry: it colours the dot (and adds `m-tl-danger` for your CSS).
- Sorting: the component keeps your order. Sort newest-first or oldest-first before passing `items`.
