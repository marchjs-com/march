`replay(recording, options?)` is a middleware that answers requests from a saved recording instead of the network. You
fill the recording once with `record()` (while talking to a real server), save it as JSON, and play it back in tests,
demos or offline development. The same request then returns the same answer every time, with no server and no
flakiness.

## When to use

- Deterministic tests of code that calls `net` or an `Api` class: replay a recording instead of writing handlers.
- Offline demos and screenshots that need real-looking data.
- A fake server whose data changes as you post (create, edit, delete): use **mock** and **crud** from `march/net/mock`
  instead. A recording is a fixed snapshot; it does not change when you write.

## How it works

A recording is a plain object `{ [requestKey]: { status, headers, data } }`. The key is the request's `key`, which by
default is method + url + query (for example `GET /api/users?page=2`), so the same call with another query is another
entry. For each request, `replay` looks the key up:

- Found: it sets the response (`from: "replay"`, `ok` is `status < 400`) and does **not** call the rest of the chain, so
  nothing goes out. If the recorded status is 400 or more it throws an `AppError` with that `status`, like a real failing
  response; the recorded body is in `error.context.body`.
- Not found: the request goes on to the next middleware and the network, or, with `strict: true`, fails with a
  `notFound` `AppError` ("Not recorded: GET /…"). Use `strict` in tests so a forgotten call is loud.

## Parameters

- `from` — the recording object (type `Recording`), usually `JSON.parse` of a saved file.
- `options.strict` — `false` by default. `true` makes unknown requests fail instead of reaching the network.

## Returns

A `Middleware` named `replay`. Register it with `net.use(...)`, or for one request with `use: [...]`. Put it before
middleware that should still see the replayed response (`log`, `timing`).

## Example

```ts
import { Net, HttpTransport, record, replay, type Recording } from "march/net";

// 1) once, against the real server: collect the answers
const tape: Recording = {};
const live = new Net().transport(new HttpTransport()).use(record(tape));
await live.get("/api/users", { category: "users" });
const saved = JSON.stringify(tape);            // write this to fixtures/users.json

// 2) in a test: answer from the file, fail on anything that was not recorded
const test = new Net().use(replay(JSON.parse(saved) as Recording, { strict: true }));
const users = await test.get("/api/users", { category: "users" });   // no network involved
```

## Common mistakes

- Expecting a changed query to match: `?page=2` and `?page=3` are different keys, so record both.
- Recording with one url or query shape and replaying with another: keys are built from the request before it is sent,
  so they must be identical.
- Forgetting `strict` in tests: an unrecorded request then silently goes to the real network.
