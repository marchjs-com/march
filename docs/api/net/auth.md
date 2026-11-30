`auth(options)` is a middleware that signs every request and recovers when the session has expired. Before a request goes
out it asks your `token()` function for the current token and writes it into a header (`authorization: Bearer <token>`
by default). If the server answers 401 and you gave a `refresh()` function, it calls `refresh()`, reads the token again
and sends the same request once more, invisibly to the code that made the call.

## When to use

- A backend that uses bearer tokens (or any token in a header): `net.use(auth({ token: () => session.token }))`.
- Access tokens that expire and can be renewed: add `refresh`.
- Public endpoints on the same client (login, health check): use `skip`.
- Cookie-based sessions need no `auth()`; the browser sends cookies by itself.

## Parameters

`auth({ token, refresh?, header?, scheme?, skip? })`:

- `token` — `() => string | null | undefined`, or the same wrapped in a `Promise`. Called before every attempt, so return
  the live value (`() => session.token`), not a copy captured earlier. A falsy token removes the header instead of
  sending `Bearer undefined`.
- `refresh` — `() => Promise<unknown>`. Called after a 401; it should renew the token that `token()` returns. Concurrent
  requests that all get 401 share one `refresh()` call. Without `refresh`, a 401 simply fails.
- `header` — header name, default `"authorization"`.
- `scheme` — prefix before the token, default `"Bearer"`. Use `""` to send the bare token (`header: "x-api-key"`).
- `skip` — `(ctx) => boolean`; return true to leave the request untouched (no header, no refresh).

## How it works

It sits in the middleware chain and wraps `next()`. The refresh-and-retry happens once per request (a flag in
`ctx.state` stops loops): if the retry also fails with 401 the error propagates as an `AppError` of type `auth`. Errors
other than 401 pass through unchanged. If `refresh()` itself rejects, that error is thrown. Place `auth()` early in
`net.use(...)` so later middleware (such as `cache`) see the header.

## Example

```ts
import { net, auth } from "march/net";

net.use(auth({
  token: () => session.accessToken,
  refresh: async () => {
    const t = await net.post<{ accessToken: string }>("/auth/refresh", undefined, { report: false });
    session.accessToken = t.accessToken;
  },
  skip: (ctx) => ctx.req.url.startsWith("/auth/"),   // never sign the auth endpoints themselves
}));
```

## Common mistakes

- Reading the token once at start-up (`token: () => savedToken` where `savedToken` is a stale constant): the function runs
  per request, so return the live value.
- Calling an endpoint inside `refresh` that itself goes through `auth()`: skip it with `skip`, or it may loop on 401.
- Expecting a retried request to count as a new request in `net:retry` events: the retry after refresh is internal to
  the middleware.
