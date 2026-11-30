`mockRequested()` answers one question: "should this run use the mock backend?". It is true when the app was started
with `march dev --mock` or when the page address has `?mock`. Use it to switch the mock on in development without
changing code, and to keep it off in production.

## When to use

- Start the mock only on request: `if (mockRequested()) net.mock(...)`.
- Share a link that opens the app on mock data (add `?mock` to the address), for demos or bug reports.
- Not a security switch: anyone can type `?mock` into a page; do not use it to guard real data.

## How it works

It reads two places each time you call it and returns a boolean:

- `globalThis.MARCH_MOCK`: the March dev build defines it when started with `--mock`; any truthy value counts.
- The page's query string: `?mock`, `?mock=1` or `?mock=true` (also as a later parameter, like `?lang=en&mock`).
  `?mock=0` or `?mock=false` do not count.

Outside a browser (Node) there is no `location`, so only `MARCH_MOCK` matters. The function reads the values at call
time, so it is cheap and not reactive.

## Returns

`true` when the mock was requested, otherwise `false`.

## Example

```ts
import { net } from "march/net";
import { mockRequested, crud } from "march/net/mock";

// main.ts: mock the API only in `march dev --mock` or at https://localhost:5173/?mock
if (mockRequested()) {
  net.mock({
    ...crud("/api/todos", [{ id: "1", title: "Try March", done: false }]),
  }, { delay: [60, 200] });
}
```

## Common mistakes

- Importing `march/net/mock` at the top of production entry code just for this check: use a dynamic `import()` inside the
  `if`, so the mock code is not shipped to every visitor.
- Expecting it to turn the mock on by itself: it only reports the request; you still call `net.mock(...)`.
- Relying on it after navigation: the query string is read when you call it; call it at start-up.
