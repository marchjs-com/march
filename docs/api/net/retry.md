`retry(options)` is a middleware that changes the retry policy of the requests passing through it: how many times to
try again, how long to wait, and for which requests. It does not retry anything itself; March's built-in retry step
(always last before the transport) reads the policy this middleware writes onto the request.

## When to use

- One group of requests needs a different policy from the app default (2 retries, 300 ms first wait, doubling, capped
  at 10 s): more patience for a flaky upload endpoint, none for a search box.
- For a single request, pass `retry` to `net.request()` instead (`retry: 4`, `retry: { count: 4, delay: 1000 }`,
  `retry: false`). For the whole app, call `net.configure({ retry: { … } })`. Use this middleware when the rule depends
  on the request, through `when`.

## How it works

For each request, if `when` is missing or returns true, `retry` merges your options over the request's current policy
(`ctx.req.retry`) and calls `next()`. The built-in step then retries a failure only when **all** of this holds:

- the request was not aborted and the attempt count is below `count`;
- the request is `idempotent`: GET, HEAD, OPTIONS, PUT and DELETE by default; POST and PATCH only with
  `idempotent: true` (which `idempotencyKey()` sets);
- the error is `retryable`: network, offline, timeout, rate limit and server errors (not 501).

Before each retry it emits `net:retry` and waits `min(max, delay * factor^attempt)` ms with random jitter, or the
server's `Retry-After` header when there is one.

## Parameters

An object; every field is optional and a missing one keeps the current value.

- `count` — retries after the first try.
- `delay` — first wait in ms.
- `factor` — multiplier per attempt.
- `max` — longest wait in ms.
- `when(ctx)` — filter; the policy applies only to requests where it returns true.

## Returns

A `Middleware` named `retry-policy`.

## Example

```ts
import { net, retry } from "march/net";

// uploads: up to 5 retries, starting at one second
net.use(retry({ count: 5, delay: 1000, when: (ctx) => ctx.req.category === "upload" }));

// search: never retry, the user will type again anyway
net.use(retry({ count: 0, when: (ctx) => ctx.req.category === "search" }));
```

## Common mistakes

- Expecting a POST to be retried because `count` is high: writes are retried only when `idempotent` is true.
- Registering it after other middleware that already sent the request: order matters, put `retry()` early in
  `net.use(...)`.
- Setting `delay` in seconds: the unit is milliseconds.
