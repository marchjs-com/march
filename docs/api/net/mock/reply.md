`reply(status, body?, headers?)` is how a mock handler answers with something other than a plain 200. It returns a
`MockReply` with the status, the body and optional headers. Use it for created resources, "not found", validation
errors, rate limits, empty 204 answers: every case where the status is part of what you want to test.

## When to use

- Test how the UI handles errors: `reply(401, ...)`, `reply(404, ...)`, `reply(422, { errors: { email: "Taken" } })`.
- Answers with another success status: `reply(201, row)`, `reply(204)`.
- Plain successful data: just return the value from the handler; no `reply` needed.

## How it works

`reply(status, body, headers)` is a shortcut for `new MockReply(status, body, headers)`. When a handler returns it, the
mock transport uses its status (the request fails in `net` for 400 and above, just like a real server: 401 becomes an
`auth` error, 404 `notFound`, 422 `validation` (400 too when its body names fields, otherwise `http`), 429 `rateLimit`, 5xx `server`), its body (copied) and its headers
over the default `content-type: application/json`. Because the body of an error response lands in
`error.context.body`, you can test field errors with the same shape your real server uses.

## Parameters

- `status` — the HTTP status number.
- `body` — the response body; optional, omit for `204`.
- `headers` — optional object of extra response headers (for example `{ "retry-after": "2" }`).

## Returns

A `MockReply`.

## Example

```ts
import { net } from "march/net";
import "march/net/mock";
import { reply } from "march/net/mock";

net.mock({
  "POST /api/login": (r) =>
    r.body.password === "secret" ? { token: "t-123" } : reply(401, { message: "Wrong password" }),
  "POST /api/users": (r) =>
    r.body.email ? reply(201, { id: "9", ...r.body }) : reply(422, { fields: { email: "Required" } }),
  "DELETE /api/users/:id": () => reply(204),
});
```

## Common mistakes

- Forgetting to `return` it from the handler: a `reply(...)` call that is not returned does nothing.
- Using `reply(200, data)` where returning `data` would do: both work; the shorter form is clearer.
- Putting field errors under a key your `normalizeErrors()` does not read: it reads `fields` or `errors`.
