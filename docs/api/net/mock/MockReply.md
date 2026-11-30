`MockReply` is the object that describes one answer of a mock handler: an HTTP status, a body and optional headers. A
mock handler that only returns data answers with status 200; to answer something else (404, 201, 401, a header such
as `retry-after`) it returns a `MockReply`. You almost never write `new MockReply(...)`: the `reply()` function builds
it.

## When to use

- A handler must answer with a status other than 200: `reply(404, ...)`, `reply(201, row)`, `reply(204)`.
- A handler must send response headers: `reply(429, { message: "Slow down" }, { "retry-after": "2" })`.
- The `instanceof MockReply` check is how the mock transport tells a prepared reply from plain data. Create the class
  directly only when you build your own transport on top of the mock.

## How it works

The class is a small immutable record with three read-only fields:

- `status` — the HTTP status number.
- `body` — the data returned as the response body (copied before it reaches the caller; `undefined` becomes `null`).
- `headers` — extra response headers, merged over the default `content-type: application/json`.

The transport turns it into a `NetResponse`: `ok` is true while `status < 400`, and failures of 400 or more become an
`AppError` in `net` like any real error (404 → `notFound`, 401 → `auth`, 429 → `rateLimit` with `retryable`,
5xx → `server`).

## Parameters

`new MockReply(status, body?, headers?)`; `headers` defaults to an empty object.

## Returns

A `MockReply` instance.

## Example

```ts
import { net } from "march/net";
import { MockReply } from "march/net/mock";

net.mock({
  "GET /api/secret": () => new MockReply(403, { message: "Admins only" }),
  "GET /api/limited": () => new MockReply(429, { message: "Slow down" }, { "retry-after": "2" }),
});
// in most code the shorter helper does the same: reply(403, { message: "Admins only" })
```

## Common mistakes

- Returning a plain `{ status: 404 }` object: it is just data and is sent as a 200 body. Use `reply()`.
