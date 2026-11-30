`fetchJson(url, options?)` is a small wrapper around the browser's `fetch` for APIs that speak JSON. It sends JSON,
reads JSON, and turns a failed HTTP status into a real `Error` that carries the status and the server's message, so a
`query()` or `mutation()` can retry, show or log it. A `query("/api/users")` with a string already uses it.

## When to use

- The function of a `query()` or `mutation()` calling a JSON API.
- Anything that is not JSON (files, text, streams, FormData bodies): use `fetch` directly.
- Calls that need different error handling: catch the error or use `fetch`.

## How it works

- Request: the default `method` is `"GET"`. The header `accept: application/json` is always set. If you pass `body`
  (anything JSON-serialisable), it is sent with `JSON.stringify` and `content-type: application/json` is added; your
  `headers` are merged last and win. `signal` is passed on, so a query that is aborted cancels its request.
- Response: the body is parsed as JSON. If it cannot be parsed (an empty `204`, HTML), the value is `null` rather than
  an exception, so a successful empty response returns `null`.
- Failure: when `response.ok` is false it throws an `Error` whose message is the server's `message`, `error.message` or
  `title` field, otherwise `HTTP <status>`; it has `status` and `body` (the parsed JSON or `null`). Network failures
  throw the underlying `TypeError`. Both are what `query` treats as retryable (5xx, 408, 429, network).
- It reports the request to the global load listener (`onLoad`), so a loading bar can follow all fetches.

## Parameters

- `url` — a string or `URL`.
- `options.method` — HTTP method. Default `"GET"`.
- `options.body` — a value sent as JSON.
- `options.headers` — extra headers (for example `authorization`).
- `options.signal` — an `AbortSignal`.

## Returns

`Promise<T>`: the parsed JSON (`null` for an empty or non-JSON body).

## Example

```ts
import { fetchJson, mutation, query } from "march/data";

type User = { id: number; name: string };

// read
const users = query<User[]>("/api/users");            // uses fetchJson internally

// write
const rename = mutation((u: User) =>
  fetchJson<User>(`/api/users/${u.id}`, { method: "PATCH", body: { name: u.name }, headers: { authorization: "Bearer …" } }),
{ invalidates: ["/api/users"] });
```

## Common mistakes

- Sending `FormData` or a `Blob` as `body`: it is stringified; use `fetch`.
- Catching only `Error` fields and ignoring `err.status`: use it to tell 401 from 500.
- Assuming a body always exists: check for `null`.
