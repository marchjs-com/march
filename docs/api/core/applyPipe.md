`applyPipe(name, value, ...args)` runs a formatting pipe by name. It is what the compiler calls for the pipe syntax in
JSX: `{price | money("EUR")}` becomes `applyPipe("money", price, "EUR")`. You can also call it yourself when you need the
same formatting in plain code.

## What a pipe is

A pipe is a small function `(value, ...args) => text` that turns raw data into something to show: a date, a price, a
file size. Pipes read the active locale (`locale()`), so the same template prints `1.234,50 €` in German and `€1,234.50` in
English, and re-renders when the language changes. They use the browser's `Intl` formatters and cache them.

## Built-in pipes

| pipe | example | result (en) |
|---|---|---|
| `date` | `{d \| date}` / `date("long")` | styles `short`, `medium` (default), `long`, `full`, or an `Intl` options object |
| `time` | `{d \| time}` | `timeStyle` short by default |
| `datetime` | `{d \| datetime}` | date and short time |
| `relative` | `{d \| relative}` | "3 hours ago", "tomorrow" |
| `number` | `{n \| number(2)}` | grouped, with optional fixed digits |
| `money` | `{n \| money("EUR", 2)}` | currency (default `USD`) |
| `percent` | `{0.256 \| percent(1)}` | "25.6%" (digits default 0) |
| `compact` | `{12500 \| compact}` | "12.5K" |
| `bytes` | `{n \| bytes}` | "1.5 MB" (1024 steps) |
| `upper` / `lower` / `title` | `{s \| title}` | locale-aware case |
| `truncate` | `{s \| truncate(20)}` | cut with "…" (default 40) |
| `default` | `{v \| default("—")}` | the fallback for `null` / `""` |
| `json` | `{o \| json}` | pretty-printed JSON |
| `list` | `{arr \| list}` | "A, B and C" |

Dates accept a `Date`, epoch milliseconds or seconds, an ISO string, or `{ seconds }` timestamps. An invalid date gives
an empty string. Missing or non-numeric numbers give an empty string too, never `NaN`.

## Parameters

- `name` — the pipe's name.
- `value` — the value to format.
- `...args` — the pipe's arguments (`"EUR"`, `2`, a style).

## Returns

A `string` for the built-in text pipes; `unknown` for a pipe you registered with `pipe(name, fn)` (it may return nodes).
Throws `unknown pipe "x" (register it with pipe())` for a name nobody registered.

## Example

```tsx
import { applyPipe, pipe } from "march";

pipe("initials", (v: string) => v.split(" ").map((w) => w[0]).join(""));

export function Invoice(props: { due: Date; total: number; owner: string }) {
  return (
    <p>
      {props.owner | initials} owes {props.total | money("EUR")} by {props.due | date("long")}
    </p>
  );
}

// the same in plain code
const label = applyPipe("money", 1234.5, "EUR"); // "€1,234.50"
```

## Common mistakes

- Using `|` where JavaScript expects bitwise or: inside JSX braces March reads it as a pipe. Write bitwise operations in
  parentheses.
- Expecting the pipe to follow a language switch when called in plain code: the call reads the locale once. In JSX it is
  reactive because it runs inside a template effect.
