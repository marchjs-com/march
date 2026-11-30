`throttleRequests()` returns the list of requests the throttle has seen: the data behind the waterfall in
`<NetworkThrottle />`. Use it to build your own request log, to assert in a test that a page really made a request, or
to measure how long a call took on a slow network.

## Returns

A read-only array of `NetRequest`, oldest first, newest last. The throttle keeps at most the last 60.

Each `NetRequest` has: `id` (a counter), `url`, `method` (upper case), `kind` (`"fetch"`, `"xhr"`, `"module"` or
`"chunk"`), `bytes` (received so far, grows while the body streams), `up` (bytes sent), and times from
`performance.now()`: `start`, `sent` (after latency and upload), `first` (the response arrived) and `end`. `status` is
the HTTP status, or `"offline"` / `"failed"`; `error` is `true` for failures. A request without `end` is still running.

Only requests that were actually throttled are recorded: bypassed ones (`throttleBypass`), calls outside the scope, and
all calls while no limit is set, are not.

## Example

```ts
import { installThrottle, setThrottle, throttleRequests, clearThrottleRequests } from "march/ui";

const uninstall = installThrottle();
setThrottle({ down: 1440, up: 675, latency: 563 });   // "Fast 3G"
clearThrottleRequests();

await (await fetch("/api/feed")).text();
const last = throttleRequests().at(-1)!;
console.log(last.method, last.url, last.status, Math.round(last.end! - last.start), "ms");
uninstall();
```

## Common mistakes

- Keeping the array and expecting it to grow: each change replaces it with a new array. Call `throttleRequests()`
  again, or subscribe with `onThrottle()`.
- Reading `end` of a request that is still running: it is `undefined` until the body is fully read (the response body
  must be consumed, for example with `await res.text()`).
