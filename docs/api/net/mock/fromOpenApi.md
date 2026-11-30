`fromOpenApi(doc)` turns an OpenAPI 3 document (the machine-readable description of a REST API, usually a
`openapi.json` file) into mock handlers: one route for every operation in the document. You get a working fake backend
from the API's contract, without writing a handler per endpoint.

## When to use

- The backend team published an OpenAPI file and you want the front end to run against it today.
- You want the mock to follow the contract so a changed API shows up as a changed mock.
- Hand-made behaviour (stateful lists, special errors): write handlers or `crud()` and merge them after these; later
  handlers win. `net.mock(doc)` and `mock(net, doc)` call `fromOpenApi` for you when you pass a document.

## How it works

For every path and HTTP method in `doc.paths`:

1. The route key is `"METHOD /path"`, with `{id}` written as `:id`. A prefix is taken from the **path part** of
   `servers[0].url` (the host is dropped): a server `https://api.x.com/v1` makes `/users` into `/v1/users`.
2. The first response whose status starts with `2` is the success response (200 when there is none).
3. The body is, in this order: the `example` of the `application/json` content, otherwise data generated from its
   `schema` by `sample()` (it follows `$ref`, `enum`, `default`, `format`, array and object shapes, using seeded fake
   data). Only `application/json` content is read.
4. The handler replies with that status and body.

Responses do not depend on the request body or on earlier requests: a POST does not change what a later GET returns.
Error responses in the document (4xx, 5xx) are not produced; use `errorRate` or your own handlers for those.

## Parameters

- `doc` — the parsed OpenAPI document (an object with `paths`, and `openapi` or `swagger`).

## Returns

A `MockHandlers` object, ready to pass to `mock()` or to spread into other handlers.

## Example

```ts
import { net } from "march/net";
import { fromOpenApi, crud } from "march/net/mock";

const doc = await fetch("/openapi.json").then((r) => r.json());

net.mock({
  ...fromOpenApi(doc),                       // every operation from the contract
  ...crud("/v1/orders", []),                 // but orders behave like a real, writable list
}, { delay: [60, 200], seed: 3 });
```

## Common mistakes

- Expecting stateful behaviour: generated answers are independent of each other; use `crud()` for writable resources.
- A server url with a path (`/v1`) while the app calls `/users`: the prefix is added, so call `/v1/users` or remove the
  path from `servers`.
- Schemas that use `oneOf` / `allOf`: they are not interpreted and fall back to placeholder words; add an `example`.
