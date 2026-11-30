`_gen(it, opts)` is a compiler output target: it turns a running generator into a component's output. When you declare a
capitalised generator function (`function* List()` or `async function* Clock()`), the compiler rewrites it into a normal
component that calls `_gen(generatorBody(props), List)`. You write the generator; you do not call `_gen`. (To make a
generator component without the compiler, use `generator(fn, opts)`.)

## When to use

Use generator components when output arrives in pieces:

- `function* List()`: each `yield` adds one more part after the previous. A long list is drawn a frame at a time, so the
  page never freezes.
- `async function* Clock()`: each `yield` replaces the previous one. Good for live values, progress and streams.

For a single async value use an async component or `<Await>`. For ordinary lists use `<For>`.

## How it works

`_gen` returns a document fragment bounded by two comment markers and fills the space between them.

- **Sync generator** (`append` by default): it draws parts until `chunk` parts are done (`Comp.chunk = n`) or about 8 ms
  have passed, then continues on the next animation frame (`requestAnimationFrame`, or a 16 ms timer when there is no
  `requestAnimationFrame`). The first frame runs synchronously, so an error in the first step is thrown to the caller; later errors
  go to the nearest `<Try>`.
- **Async generator** (`replace` by default): the nearest `<Try loading={…}>` content (or the built-in spinner) shows
  until the first `yield`; each later `yield` replaces the previous output, and what the previous step created (effects,
  cleanups) is disposed, so a ticking clock does not pile up work.
- `Comp.yields = "append" | "replace"` turns either default around.
- When the component is removed the generator's `return()` runs (its `finally` blocks run), values that arrive later are
  dropped, and a half-drawn list stops.

## Parameters

- `it` — the generator object (`fn(props)`), sync or async.
- `opts` — `{ chunk?: number; yields?: "append" | "replace" }`. The compiler passes the component function itself, so
  `List.chunk = 20` works.

## Returns

A `Node` (a fragment) that the component returns.

## Example

```tsx
// Draws 5,000 rows without blocking: each frame adds as many as fit in ~8 ms.
export function* Rows(props: { items: string[] }) {
  for (const name of props.items) yield <li>{name}</li>;
}

// Each yield replaces the previous one.
export async function* Clock() {
  while (true) {
    yield <time>{new Date().toLocaleTimeString()}</time>;
    await new Promise((r) => setTimeout(r, 1000));
  }
}
Rows.chunk = 50; // draw 50 rows per frame
```

## Common mistakes

- Expecting a sync generator to be reactive: it is not re-run when signals change; it runs once. Use `<For>` for lists
  that change.
- Forgetting `try/finally` for resources in an infinite generator: cleanup relies on `finally`.
