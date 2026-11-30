`record(into)` is a middleware that saves every response it sees into an object you provide. The object maps a request key
(`METHOD url?query`) to `{ status, headers, data }`, and it is plain JSON, so you can write it to a file and later feed it
to `replay()` to run a test or demo without a server. It is the "capture" half of record-and-replay.

## When to use

- Building fixtures for tests from a real backend instead of hand-writing responses.
- Making an offline demo or a reproducible bug report: capture a session once, replay it anywhere.
- Not for production data collection: responses may contain personal data.

## Parameters and returns

- `into` — a `Recording`: `Record<string, { status, headers, data }>`. Pass `{}` and keep the reference; the middleware
  fills it as responses arrive.
- Returns a `Middleware` named `record`.

## How it works

Once the request has finished, if a response arrived it stores `into[ctx.req.key] = { status, headers, data }`. The key is
`METHOD url?query` unless the request set its own `key`; the same key overwrites the earlier entry, so the recording keeps the
latest response per key. Error responses (HTTP 404, 422, 500...) are recorded too, even though `Net` throws them as an
`AppError`: `replay` answers them with the same status and the same error. Only a request that got no response at all (a
network error, a timeout) leaves nothing in the recording. Install `record` before `cache()` if you want cache hits recorded too; installed after it, it
only sees requests that reached it.

## Example

```ts
import { createNet, record, replay, type Recording } from "march/net";

// 1. Capture while using the real backend (e.g. in a dev tool)
const recording: Recording = {};
const live = createNet({ baseUrl: "https://api.example.com" }).use(record(recording));
await live.get("/users", { query: { page: 1 } });
localStorage.setItem("fixtures", JSON.stringify(recording));      // JSON-safe

// 2. Replay later: no server needed
const saved: Recording = JSON.parse(localStorage.getItem("fixtures") ?? "{}");
const offline = createNet({ baseUrl: "https://api.example.com" }).use(replay(saved, { strict: true }));
const users = await offline.get("/users", { query: { page: 1 } });  // served from the recording
```

## Common mistakes

- Recording and then changing the URL, query or key order in the test: `replay` looks up the exact key.
- Expecting a failed network call in the recording: error responses (4xx/5xx) are stored, but a request that got no response is not.
- Saving a binary (`blob`) response: Blobs are not JSON-safe.
- Committing a recording that contains tokens or personal data: scrub it first.
