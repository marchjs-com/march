`toDate(value)` turns "something that means a moment in time" into a real `Date`, or `null` when it cannot. The
built-in `date`, `time`, `datetime` and `relative` pipes use it, so what it accepts is exactly what those pipes accept.
Use it in your own code and pipes to handle timestamps the same way.

## When to use

- A value comes from an API or database and might be an ISO string, epoch seconds, epoch milliseconds, a `Date` or a
  Firestore-style timestamp object: normalise it first.
- Writing a custom pipe that formats dates: `const d = toDate(v); if (!d) return "";`.
- When you control the data and it is always a `Date`: use it directly.

## How it works

The input is checked in this order:

1. `null`, `undefined` or `""`: returns `null`.
2. A `Date`: returned as is if valid, `null` if it is an invalid date.
3. A number: **below 1e11 it is epoch seconds**, from there up it is epoch milliseconds. So `1700000000` is November
   2023 and `1700000000000` is the same moment. (Milliseconds before 1973 would be misread; pass a `Date` for those.)
4. An object with `seconds` or `_seconds` (a Firestore timestamp, plus optional `nanoseconds` / `_nanoseconds`): converted
   to a `Date`. Otherwise an object with a `toDate()` method has it called.
5. Anything else goes through `new Date(value)`, which understands ISO strings; if the result is invalid, `null`.

The function does not read signals and has no locale; it is a plain conversion. It returns the same `Date` instance when
given a valid `Date` (it does not copy).

## Parameters

- `v` (`unknown`): any of the shapes above.

## Returns

`Date | null`: a valid `Date`, or `null` for empty, unparsable or invalid input.

## Example

```tsx
import { toDate, pipe, locale } from "march";

toDate("2026-11-30T10:00:00Z");       // Date
toDate(1796032800);                    // seconds, same moment as 1796032800000
toDate({ seconds: 1796032800 });       // Firestore-style
toDate("not a date");                  // null

// a custom pipe: "Mon" style short weekday, or nothing for bad input
pipe("weekday", (v: unknown) => {
  const d = toDate(v);
  return d ? new Intl.DateTimeFormat(locale(), { weekday: "short" }).format(d) : "";
});
```

## Common mistakes

- Forgetting the `null`: `toDate(x).getTime()` throws for bad input. Check first.
- Passing small millisecond values (before 1973) as numbers: they are read as seconds.
- Expecting a string like `"30/11/2026"` to parse: it is not ISO and `new Date` may give `null` or a wrong date. Parse
  it yourself.
