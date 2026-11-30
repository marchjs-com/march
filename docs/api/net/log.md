`log(options?)` is a development middleware that prints one line for every request that passes through `Net`: the method,
the URL, the status (or the error message), where the response came from and how long it took. It is the quickest way to
see what your app is actually sending without opening the browser's network tab.

## When to use

- While building or debugging: `if (import.meta.env.DEV) net.use(log())`.
- Sending request summaries to your own logger or an on-screen panel (`out`).
- Narrowing the noise to one area (`filter`).
- Not as production telemetry: it logs every URL, including query strings that may hold private data.

## Parameters

`log({ out?, filter? })`:

- `out` — `(line: string, ctx: Ctx) => void`. Where each line goes. Default `console.debug(line)`. The `ctx` gives you the
  full request and response if you want more than the text.
- `filter` — `(ctx: Ctx) => boolean`. Return false to skip a request. It runs after the request finished, so
  `ctx.res` is available when the server answered (for example `ctx.res?.status`), and when the request failed the error is on
  `ctx.error`, so `filter: (ctx) => !ctx.error` shows only the requests that worked.

Line format: success `GET /api/users → 200 network 123ms`, where the third part is `ctx.res.from` (`network`, `cache`, `mock`,
`replay`, `run`); failure `GET /api/users ✖ HTTP 500 456ms`, after which the error is rethrown unchanged.

## How it works

It wraps `next()`, so the time includes every middleware after it plus the retry and timeout steps, and it measures one
logical request, not each retry. Install it first to measure everything, or last to measure the transport alone. A
request answered by `cache()` before it reaches `log` is not seen if `cache` is installed earlier in the chain.

## Example

```ts
import { net, log, cache } from "march/net";

// Print only non-200 answers and the billing area to a debug panel
net.use(cache(), log({
  filter: (ctx) => ctx.res?.status !== 200 || ctx.req.url.startsWith("/api/billing"),
  out: (line, ctx) => debugPanel.add({ line, id: ctx.id }),
}));

// Default: console.debug for everything
net.use(log());
```

## Common mistakes

- Leaving `log()` in a production build: URLs and timings are logged on every request.
- Expecting the line to show the request body or headers: it prints only method, URL, status and time; read `ctx.req`
  inside `out`.
- Using `filter` to hide requests from other middleware: it only decides whether this line is printed.
