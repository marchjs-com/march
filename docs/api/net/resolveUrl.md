`resolveUrl(url, scheme)` turns the short address forms March uses for sockets and streams (`"ws:/live"`,
`"sse:/events"`, or just `"/live"`) into a full address that the browser's `WebSocket` or `EventSource` can open. It is a
small helper used inside the transports; you rarely call it yourself.

## When to use

Almost never in app code: `socket("ws:/live")`, `net.request({ url: "ws:/rpc" })` and `SseTransport` already call it.
Use it when you write your own transport, or when you want to show or log the final address, for example in a
diagnostics panel.

## How it works

1. A leading `ws:`, `wss:` or `sse:` prefix is removed.
2. What is left is resolved against the current page address (`location.href`; outside a browser it assumes
   `http://localhost/`). So `/live` on `https://app.example.com` becomes `https://app.example.com/live`; an absolute
   address stays as it is.
3. The protocol is set from `scheme`. With `"ws"` it becomes `wss:` when the page is `https:` or the input started with
   `wss:`, otherwise `ws:`. With `"http"` the protocol the address already has (the page's `http:` or `https:`) is kept.

## Parameters

- `url` — the address, with or without a `ws:` / `wss:` / `sse:` prefix, absolute or relative to the page.
- `scheme` — `"ws"` for WebSocket addresses, `"http"` for server-sent events and other HTTP-based streams.

## Returns

The full address as a string (`URL.href`).

## Example

```ts
import { resolveUrl } from "march/net";

// the page is https://app.example.com/dashboard
resolveUrl("ws:/live", "ws");        // "wss://app.example.com/live"
resolveUrl("sse:/events", "http");   // "https://app.example.com/events"
resolveUrl("/live", "ws");           // "wss://app.example.com/live"
```

## Common mistakes

- Passing `"http"` for a WebSocket address: you keep an `https:` address, which `new WebSocket()` does not accept in
  every browser. Use `"ws"`.
- Expecting a query string to be added: `resolveUrl` does not add one; build it first with `buildUrl`.
