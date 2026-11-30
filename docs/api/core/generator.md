`generator` turns a **generator function** into a March component whose output arrives **piece by piece** instead of all at
once. A `function*` component adds each `yield` after the previous one, a frame at a time, so a very long list never blocks
the browser; an `async function*` component replaces its output with each `yield`, so a clock or a live feed is a loop.

For capitalised `function*` / `async function*` **declarations** the compiler does this for you. `generator(fn)` is the
manual form, for generators written as expressions, or in code without the compiler.

## When to use

- Draw a very long or expensive list progressively (the first rows appear at once): `function* List() { for (…) yield <Row/> }`.
- A stream: messages arriving over a socket, appended one by one (`async function*` with `yields: "append"`).
- A value that is renewed by time or events and replaces itself: a countdown, polling results (`async function*`, replace).
- A single value that changes on its own is better as a signal; `generator` is for flowing or progressive content.
- A list that is data you already have and can change: `For`.

## How it works

`generator(fn, opts)` returns a component `C`. Each time `C(props)` is called it starts `fn(props)`, a generator, and renders
what it yields into a region marked by two comment nodes.

- **Sync generator (`function*`)**: each `yield` is **appended**. The body is stepped in slices: as many yields as fit in
  about 8 ms (or `chunk` yields when `chunk` is set), then the rest continues on the next animation frame. The first slice
  runs at once, so an error before the first yield is thrown normally; later errors go to the nearest `<Try>`.
- **Async generator (`async function*`)**: each `yield` **replaces** the previous output. Until the first yield, the nearest
  `<Try loading>` content (or the default spinner) shows.
- **`yields`**: `"append"` or `"replace"` flips the default of either kind. `chunk` only matters for sync generators.
- **Ownership.** The generator body runs under an owner of its own. In replace mode, what one step created (effects,
  child components) is disposed when the next yield replaces it; a ticking clock does not pile up effects.
- **Removal.** When the component is removed, the generator's `return()` runs (so `finally` blocks run), a value that arrives
  afterwards is dropped, and a half-drawn list stops.

## Parameters

- `fn` — a generator function `(props) => Generator | AsyncGenerator` yielding anything renderable.
- `opts` — `{ chunk?: number; yields?: "append" | "replace" }`. The same fields can also be set as static properties on the
  component (`List.chunk = 20`).

## Returns

A component (with `chunk` and `yields` properties).

## Example

```tsx
import { generator } from "march";

// a long list drawn 50 rows per frame: the page stays responsive
const BigList = generator(function* BigList(props: { rows: string[] }) {
  for (const row of props.rows) yield <li>{row}</li>;
}, { chunk: 50 });

// a clock: each yield replaces the previous one
const Clock = generator(async function* Clock() {
  while (true) {
    yield <time>{new Date().toLocaleTimeString()}</time>;
    await new Promise((r) => setTimeout(r, 1000));
  }
});

<ul><BigList rows={names} /></ul>;
```

## Common mistakes

- Using it for a value that simply changes (a counter): a signal is simpler and cheaper.
- An endless `async function*` without `await`: it spins forever and never frees the thread.
- Expecting later reads of `props` to update: the generator reads props as it runs; to follow changes, read inside an
  effect or use a signal.
- Forgetting a `finally` for cleanup: it runs on removal, so put timers and sockets in `try … finally`.
