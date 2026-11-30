`HttpTransport` is the transport that sends requests with `fetch()`. A `Net` hands each request to a transport after its
middleware ran; the HTTP one turns the normalized request into a real network call and the response back into
`{ status, ok, headers, data }`. `createNet()` registers it as `"http"`, so ordinary `net.get("/api/x")` calls already use it.
You create one yourself only to give a `Net` a different `fetch` (a test double, a polyfill, a signed-request wrapper).

## When to use

- `new Net().transport(new HttpTransport())`: a hand-built client that needs HTTP.
- Tests: `new HttpTransport(fakeFetch)` to run real `Net` logic against a fake `fetch` without network.
- Not for WebSockets or server-sent events: those are `WsTransport` and `SseTransport`.

## Parameters and behavior

`new HttpTransport(fetchFn?)`: `fetchFn` defaults to `globalThis.fetch` looked up at call time, so replacing the global
later still works.

For every request it:

- Builds the URL from `req.url` plus `req.query` (`buildUrl`) and passes `method`, headers and `signal` to `fetch`.
- Sets `accept: application/json` for `responseType: "json"` (else `*/*`), unless you set an `accept` header.
- Sends the body: a string, `FormData`, `Blob`, `URLSearchParams`, `ArrayBuffer` or typed array as is; any other value is
  `JSON.stringify`-ed and gets `content-type: application/json` (unless you set one). No body sends nothing.
- Reads the response: `responseType: "blob"` returns a `Blob`; otherwise the text is read, and when `content-length` is known
  it is read as a stream and `ctx.progress(loaded, total)` fires `net:progress` events. The text is parsed by `parseBody`
  (a failed response is always parsed as JSON/text so error bodies are kept).
- Announces the request to `march`'s global load listener (`onLoad`) as kind `"net"`, so a global loading bar sees it;
  `prefetch`-priority requests are marked background.
- Returns `from: "network"`. It does not throw for 4xx/5xx: `Net` turns `!ok` responses into an `AppError`.

## Example

```ts
import { Net, HttpTransport } from "march/net";

// A test client with a fake fetch
const calls: string[] = [];
const fakeFetch: typeof fetch = async (url, init) => {
  calls.push(`${init?.method} ${url}`);
  return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "content-type": "application/json" } });
};
const test = new Net({ baseUrl: "http://test" }).transport(new HttpTransport(fakeFetch));
await test.post("/items", { name: "a" });   // calls: ["POST http://test/items"]
```

## Common mistakes

- Creating a `Net` with `new Net()` and no transports: requests fail with `No transport "http"`.
- Reading download progress for a response without `content-length` (or gzip-chunked): no `net:progress` events fire.
- Sending an object body with an explicit `content-type` other than JSON: it is still `JSON.stringify`-ed.
