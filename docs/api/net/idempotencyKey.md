`idempotencyKey()` makes writes safe to retry. It is a middleware that adds an `idempotency-key` header (a random UUID)
to POST and PATCH requests. The key is created once per logical request and stays the same on every retry, so a server
that supports idempotency keys (Stripe-style APIs) recognizes a repeated request and does the work only once. It also
marks the request `idempotent`, which is what lets `Net` retry it at all.

It is a constant factory (`idempotencyKey(options?)` returns the middleware).

## When to use

- Payments, orders and any non-repeatable POST/PATCH where a lost response must not cause a double charge.
- A flaky network where you want automatic retries for writes, not just reads.
- The server must actually honour the header. If it ignores it, retries can create duplicates; do not install this
  middleware then.

## Parameters

`idempotencyKey({ header?, methods? })`:

- `header` — header name, default `"idempotency-key"`.
- `methods` — which HTTP methods get a key, default `["POST", "PATCH"]` (PUT and DELETE are idempotent by nature and are
  retried anyway).

## How it works

The middleware runs before the built-in retry step, so the key it sets stays in `ctx.req.headers` across attempts: first
try and retries send the same UUID. It uses `crypto.randomUUID()` and a time-plus-random fallback. A header you set
yourself on the call (`headers: { "idempotency-key": myKey }`) is kept. After setting the key it sets
`ctx.req.idempotent = true`, so a network error, timeout, 429 or 5xx is retried according to the retry settings
(2 retries, 300 ms backoff by default).

## Example

```ts
import { net, idempotencyKey } from "march/net";

net.use(idempotencyKey());                       // POST and PATCH get a key

// One click on "Pay": if the response is lost and net retries, the server sees the same key twice
// and charges once.
export const pay = (orderId: string) =>
  net.post<{ receipt: string }>("/api/payments", { orderId }, { retry: { count: 3, delay: 500 } });

// A different header and extra method for a server with its own convention
net.use(idempotencyKey({ header: "x-request-id", methods: ["POST", "PUT", "PATCH"] }));
```

## Common mistakes

- Installing it for a server that ignores the header: retries then repeat the write.
- Generating a new key for each user click inside your own code and expecting retries to reuse it: the middleware keeps the
  same key only for retries of one request; a second `net.post` is a new request with a new key.
- Expecting DELETE or PUT to get a key: add them via `methods` if your server needs it.
