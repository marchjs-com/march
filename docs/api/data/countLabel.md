`countLabel(n, max = 99)` turns a count into the short text a badge shows: the number itself up to `max`, and
`"<max>+"` above it. `countLabel(7)` is `"7"`, `countLabel(120)` is `"99+"`. It is the formatter Badge uses for its
count badges, exported so your own markup (a custom notification dot, the browser tab's title) caps numbers the
same way.

## When to use

Use it when you show a count outside a Badge and want it to match the badges on the page: `(99+) Inbox` in the browser
tab's title, a canvas drawing. Inside a Badge you do not call it: `<Badge count={n} max={999} />` already uses it,
and its `format` prop replaces it when you need another style ("1.2k").

## Parameters

- `n` — the count. It is written with `String(n)`, so pass a whole number; there is no locale formatting and no
  thousands separator.
- `max` — the largest number written in full. Default 99.

## Returns

A string: `String(n)` when `n <= max`, otherwise `` `${max}+` ``. Zero and negative numbers are returned as they are;
hiding a zero count is the caller's job (Badge does it unless `showZero`).

## Example

```ts
import { countLabel } from "march/data";
import { effect } from "march";

countLabel(5);          // "5"
countLabel(100);        // "99+"
countLabel(1200, 999);  // "999+"

// the browser tab's title caps its number like the badges on the page
function syncTitle(unread: () => number) {
  effect(() => {
    const n = unread();
    document.title = n ? `(${countLabel(n)}) Inbox` : "Inbox";
  });
}
```

## Common mistakes

- Passing a fraction or a string: the value is printed as it is (`"3.5"`, or a string compared as a number).
- Expecting localised digits or separators (`"1.234"`): write your own formatter with `Intl.NumberFormat` (and pass
  it to Badge's `format`).
- Forgetting that the screen-reader text needs the real number: a "99+" label should come with an accessible name
  that says what is counted.
