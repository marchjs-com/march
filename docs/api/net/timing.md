`timing()` is a middleware that measures how long each request took and reads the server's own timing report. It
writes the results into `ctx.state`, where your other middleware, logs or a debug panel can use them. It changes nothing
about the request or response.

## When to use

- You want a number for "how slow is this endpoint" in production monitoring or a development panel.
- You want to see what the server says about its own work (database time, cache time) next to the browser's total.
- For a quick console line per request, `log()` already prints the duration; use `timing()` when code needs the numbers.

## How it works

It records a start time, calls `next()`, and in a `finally` block (so it also runs when the request fails) stores:

- `ctx.state.ms`: total milliseconds, rounded, measured with `performance.now()` (falls back to `Date.now()`). It spans
  everything below it in the chain, including waits for retries, so place it where you want the measurement to start.
- `ctx.state.serverTiming`: only when the response has a `Server-Timing` header. The header is split into an object
  `{ name: ms }` using each entry's `dur=` value (an entry without `dur` becomes `0`). For
  `Server-Timing: db;dur=53, cache;desc="hit"` you get `{ db: 53, cache: 0 }`.

The browser only exposes `Server-Timing` to JavaScript for same-origin responses, or cross-origin ones that send
`Timing-Allow-Origin`; otherwise the header is absent and `serverTiming` is not set. The request's `steps` list (what the
request inspector draws) is recorded separately by `net` itself.

## Parameters

None.

## Returns

A `Middleware` named `timing`.

## Example

```ts
import { net, timing } from "march/net";

net.use(timing());                       // first: it measures everything after it
net.use(async (ctx, next) => {
  await next();
  const ms = ctx.state["ms"] as number;
  if (ms > 2000) console.warn(`${ctx.req.method} ${ctx.req.url} took ${ms} ms`, ctx.state["serverTiming"]);
});
```

## Common mistakes

- Reading `ctx.state.ms` before `await next()` returns: it is set only afterwards.
- Registering it last and expecting the total request time: it measures what is below it, not what is above.
- Expecting `serverTiming` on cross-origin calls without `Timing-Allow-Origin`: the browser hides the header.
