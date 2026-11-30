`throttledFetch(raw, input, init?, kind?)` sends one request through the network throttle. It is the function behind
the wrapped `window.fetch` that `installThrottle()` sets up. Call it yourself when you want to slow a single request
without wrapping the page's `fetch`, or when you provide your own fetch implementation (a mock server, a service
worker client).

## Parameters

- `raw` — the `fetch` function that really talks to the network (`fetch`, or your mock). The throttle calls it after
  the wait.
- `input` — URL string, `URL` or `Request`, as for `fetch`.
- `init` — the usual `RequestInit`. Its `body` size is measured (string, Blob, ArrayBuffer / typed array,
  URLSearchParams, FormData) to compute the upload time; other bodies count as 0 bytes.
- `kind` — how the request is labelled in `throttleRequests()`: `"fetch"` (default), `"xhr"`, `"module"` or `"chunk"`.

## Returns

A `Promise<Response>` that behaves like the real response, but whose body is a stream paced in 8 KB pieces at the
current incoming bandwidth. `status`, `headers`, `url`, `redirected` and `type` are copied. The wait, the first byte and
the end are recorded on the request's entry.

## How it works

1. The request is recorded (visible in the waterfall).
2. It waits `latency` plus `body bytes × 8 / up` ms. When the profile is offline it waits 20 ms and rejects with
   `TypeError: Failed to fetch (offline: network throttle)`.
3. `raw` is called; a network error from it is recorded as `failed` and rethrown.
4. The response body is read from the real response and re-emitted slowly. The incoming speed is read per piece, so a
   `setThrottle()` made mid-download changes the pace for the rest.

It ignores the scope and `throttleBypass()`: calling it always throttles (only the profile's own limits apply).

## Example

```ts
import { throttledFetch, setThrottle } from "march/ui";

setThrottle({ down: 1440, up: 675, latency: 563 });   // "Fast 3G"
const real = globalThis.fetch.bind(globalThis);

// Slow one request only; the rest of the app keeps full speed
const res = await throttledFetch(real, "/api/report.json");
const report = await res.json();
```

## Common mistakes

- Passing the wrapped `fetch` as `raw` after `installThrottle()`: the request is slowed twice. Take the real one
  before installing.
- Not reading the body: the download is paced lazily as the stream is read, so an unread response never finishes.
