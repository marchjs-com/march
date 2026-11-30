`query` is a reactive object holding the current address's query string: `?tab=2&tag=a&tag=b` reads as
`{ tab: "2", tag: ["a", "b"] }`. It is a computed value you call (`query()`); pages update when the query changes.

## When to use

- Filters, search text, sort order, current tab or page number, anything that should survive a reload and be shareable
  as a link: keep it in the query and read it with **query()**.
- Writing it: `setQuery({ tab: "3" })`. One key as a signal-like getter/setter: `queryParam("tab", "1")`.
- Segments of the path (`/users/42`): `params()`.

## How it works

The query string is parsed with `URLSearchParams`. Every value is a **string**; a key that appears once is a string, and a
key that repeats becomes an array of strings in order. A key with no value (`?flag`) is `""`. A missing key is
`undefined`, so give your own default (`query().tab ?? "1"`). It updates when the address changes through `navigate`,
`setQuery`, links or Back. The same values are on `props.query` of a page and `to.query` in guards (there, only the
last value of a repeated key). Keys that start with `~` belong to named outlets (`?~aside=/users/7`) and also appear.

## Example

```tsx
import { query, setQuery } from "march/router";

function Results() {
  // "?q=cats&page=2"; the address is the single source of truth
  const q = () => (query().q as string | undefined) ?? "";
  const page = () => Number(query().page ?? 1);
  return <div>
    <input value={q()} on:input={(e: Event) => setQuery({ q: (e.target as HTMLInputElement).value, page: null })} />
    <button on:click={() => setQuery({ page: page() + 1 })}>Next page ({() => page() + 1})</button>
  </div>;
}
```

## Common mistakes

- Treating a value as a number or boolean: all are strings; convert them.
- Assuming a string: a repeated key is an array (`query().tag`); check with `Array.isArray`.
- Mutating the object: it is a fresh read-only snapshot per change. Write with `setQuery`.
