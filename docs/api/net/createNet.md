`createNet(config?)` builds a new, ready-to-use `Net`: a request client with the three standard transports registered
(`HttpTransport` as `http`, `WsTransport` as `ws`, `SseTransport` as `sse`). The shared `net` export is exactly
`createNet()` called once. Use it when you need another client with its own settings, middleware and counters.

## When to use

- A second backend with a different `baseUrl`, timeout or auth: `createNet({ baseUrl: "https://billing.example.com" })`.
- Tests that need a clean client per test (no shared cache, no shared middleware).
- You want the standard transports. `new Net()` alone has none, so any request would fail with `No transport "http"`.

If one backend is enough, configure the shared `net` instead.

## Parameters and returns

- `config` (optional): a partial `NetConfig` with `baseUrl` (default `""`), `timeout` in ms (default 30000), `retry`
  (`{ count: 2, delay: 300, max: 10000, factor: 2 }`, partial values are merged), `maxConcurrent` (default 6) and
  `headers` (default `{}`, sent on every request).
- Returns the `Net`, so you can keep chaining `.use(...)`, `.transport(...)`.

Each instance has its own middleware list, cache store, event listeners, `pending()` counts, offline queue and
`online` signal. They do not share state with `net`. Note that `Api` classes use the shared `net` unless you pass
`api(MyApi, { net: yours })`.

## Example

```ts
import { createNet, auth, cache, api, Api } from "march/net";

const billing = createNet({ baseUrl: "https://billing.example.com", timeout: 10_000, headers: { "x-app": "portal" } })
  .use(auth({ token: () => session.billingToken }), cache());

class InvoicesApi extends Api {
  base = "/invoices";
  list = this.get<Invoice[]>("/", { cache: "1m" });
}

// This Api talks to the billing client, not to the shared net
export const invoices = api(InvoicesApi, { net: billing });
```

## Common mistakes

- Expecting the second client to share the first one's `net.pending()` or cache: each `Net` is isolated.
- Passing a `retry` of `false` in `config`: `config.retry` takes the options object; `false` is a per-request option.
- Creating a new `Net` inside a component on every render: create it once at module level.
