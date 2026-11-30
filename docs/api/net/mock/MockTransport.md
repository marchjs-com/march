`MockTransport` is the transport behind `net.mock()`: it takes a request, finds the matching handler and answers with a
delay, a possible simulated failure and a status. App code uses `net.mock(...)` or `mock(net, ...)`; you create a
`MockTransport` yourself only to put a mock on a **different transport slot or Net** than the default, or to test the
mock itself.

## When to use

- Normal case: `net.mock(handlers, options)`: it builds a `MockTransport` for you and returns a controller.
- A mock registered under another name (`net.transport(new MockTransport(h), "mock")`, then `transport: "mock"` on a
  request or a `mock:` address), so only chosen requests are mocked.
- Not for WebSockets: those are `mockSocketServer`.

## How it works

`new MockTransport(handlers, options, fallback)`. It implements `send(ctx)`:

1. Looks for a route matching the request method and path; routes are tried newest-first, so handlers added later win.
2. If none matches and `passthrough` is on and there is a `fallback` transport, the request goes to the fallback.
3. Waits `delay` ms (a number, or random within `[min, max]`), reporting progress in four steps, then counts a `hit`.
4. With probability `errorRate` it answers 503 "Mock: simulated failure". An unknown route is 404
   "Mock: no handler for …".
5. Calls the handler (a function receives `{ method, path, params, query, body, headers, fake }`, anything else is
   returned as is). A thrown error becomes 500 with its message. A `MockReply` gives its own status and headers; other
   results are 200. Bodies are copied, so changing a response never changes the handler's data.

Public members: `options` (a signal with `delay`, `errorRate`, `passthrough`; default `[40, 160]`, `0`, `false`), `hits`
(a signal counting answered requests), `set(options)` (change at run time), `add(handlers)`.

## Parameters

- `handlers` — routes, as for `mock()` (not an OpenAPI document; convert it with `fromOpenApi`). Default none.
- `options` — `delay`, `errorRate`, `seed` (for data and failures), `passthrough`.
- `fallback` — the transport that receives unknown routes when `passthrough` is on.

## Example

```ts
import { Net } from "march/net";
import { MockTransport, crud } from "march/net/mock";

const api = new Net({ baseUrl: "" }).transport(new MockTransport({
  ...crud("/todos", [{ id: "1", title: "Write docs", done: false }]),
}, { delay: 30, seed: 5 }), "http");

const todos = await api.get<{ title: string }[]>("/todos");
console.log(todos[0]?.title);   // "Write docs"
```

## Common mistakes

- Passing an OpenAPI document as `handlers`: only `mock()` converts it; here use `fromOpenApi(doc)`.
- Expecting `hits` to include failed-before-handler cases: unknown routes and simulated failures still count as answered.
- Setting `seed` through `set()`: the seed is read at construction only.
