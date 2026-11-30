`headersOf(headers)` converts a `Headers` object (what `fetch` returns) into a plain object whose keys are all lower-case.
`HttpTransport` uses it to fill `res.headers` of every response, which is why you can always read
`res.headers["content-type"]` or `res.headers["retry-after"]` without worrying about how the server capitalized them. It is
an internal helper that you only need when you write your own transport or test one.

## Parameters and returns

- `h` — a `Headers` instance, or `null` / `undefined`.
- Returns `Record<string, string>`: each header name lower-cased, its value as sent. For `null` or `undefined` it returns
  `{}`. If a header appears several times the browser has already joined its values with a comma.

## When to use

- Writing a custom `Transport` around `fetch` or `XMLHttpRequest`: use it to build a `NetResponse`.
- In tests, to compare headers without worrying about case.
- In app code you rarely call it: read `await net.send(...)` and use `res.headers`.

## Example

```ts
import { headersOf, type Transport, type NetResponse, type Ctx } from "march/net";

// A transport that adds a timestamp to every response
export const stamped: Transport = {
  name: "stamped",
  async send(ctx: Ctx): Promise<NetResponse> {
    const r = await fetch(ctx.req.url, { signal: ctx.signal });
    return { status: r.status, ok: r.ok, headers: { ...headersOf(r.headers), "x-received": String(Date.now()) }, data: await r.json() };
  },
};

headersOf(new Headers({ "Content-Type": "text/html", "X-Id": "7" }));
// { "content-type": "text/html", "x-id": "7" }
```

## Common mistakes

- Looking up `res.headers["Content-Type"]`: keys are lower-case, use `"content-type"`.
- Expecting `Set-Cookie` to be readable: the browser hides it from scripts.
- Expecting a cross-origin response to expose every header: the server must list it in
  `Access-Control-Expose-Headers`.
