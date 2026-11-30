`compose(middleware, terminal)` joins a list of middleware and a final handler into one function that runs them as a chain.
It is the engine `Net` uses for every request. App code does not call it: you register middleware with `net.use(...)`. It
is exported for people who write their own client or want to test a middleware chain in isolation.

## How middleware chains work

Each middleware is `(ctx, next) => …`. It may do work before calling `await next()` (the request is still being built:
set headers, start a timer), and work after it returns (the response is in `ctx.res`). Not calling `next()` stops the chain:
that is how `cache()` and `replay()` answer without a network call. Throwing an error ends the chain with a failure, and an
outer middleware can `catch` it (`auth()` does that to refresh a token). `next()` may be called more than once: each call
re-runs everything below that middleware, which is how retries work.

## Parameters and returns

- `mws` — a list of middleware, outermost first.
- `terminal` — `(ctx) => Promise<void>` that runs when every middleware called `next()` (in `Net`, the transport).
- Returns `(ctx) => Promise<void>`. Run it with a `Ctx`.

Every step is timed and pushed to `ctx.steps` as `{ name, start, ms, ok }` (the request inspector draws these). The name
comes from the middleware's `mwName` (see `named`), else its function name, else `"middleware"`; the terminal is
`transport:<name>`.

## Example

```ts
import { compose, named, type Ctx } from "march/net";

const order: string[] = [];
const a = named("a", async (_ctx: Ctx, next) => { order.push("a before"); await next(); order.push("a after"); });
const b = named("b", async (_ctx: Ctx, next) => { order.push("b before"); await next(); order.push("b after"); });

const run = compose([a, b], async (ctx) => { order.push("transport"); ctx.res = { status: 200, ok: true, headers: {}, data: 1 }; });
await run(fakeCtx());
// order: a before, b before, transport, b after, a after
// fakeCtx().steps now holds timings for "a", "b" and "transport:http"
```

## Common mistakes

- Forgetting `await next()` (or `return next()`): the code after it runs before the rest of the chain finishes.
- Forgetting to call `next()` at all unless you meant to answer the request yourself.
- Using `compose` in app code to add behavior: write a middleware and `net.use()` it.
