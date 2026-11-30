`sleep(ms, signal?)` returns a promise that resolves after `ms` milliseconds and rejects at once when an `AbortSignal`
aborts. March uses it for retry waits and for the mock provider's fake latency; you can use it anywhere you want a
pause that can be cancelled.

## When to use

- Waiting between the steps of your own polling or retry loop, with a way out when the user leaves the page.
- Tests and demos that need a short delay.
- A plain `setTimeout` is fine when nothing needs to cancel the wait. `sleep` is for waits that must not outlive their
  request or component.

## How it works

It starts a timer and resolves when it fires. If a `signal` is given and is already aborted, the promise rejects
immediately; if it aborts later, the timer is cleared and the promise rejects. The rejection is an `AppError` named
`AbortError` of type `abort`, so `isAbort(error)` is true and March's error collector treats it as "not a failure".

## Parameters

- `ms` — how long to wait, in milliseconds.
- `signal` — optional `AbortSignal` that cancels the wait. Inside a middleware use `ctx.signal`; it also fires when a
  `policy: "latest"` request replaces this one and on timeouts.

## Returns

`Promise<void>`.

## Example

```ts
import { net, sleep, isAbort } from "march/net";

// poll a job every second until it finishes; stop quietly when cancelled
async function waitForJob(id: string, signal: AbortSignal): Promise<unknown> {
  for (;;) {
    const job = await net.get<{ status: string; result?: unknown }>(`/api/jobs/${id}`, { signal, category: "jobs" });
    if (job.status !== "pending") return job.result;
    try { await sleep(1000, signal); } catch (e) { if (isAbort(e)) return undefined; throw e; }
  }
}
```

## Common mistakes

- Not catching the rejection: when the signal aborts, `await sleep(...)` throws; check `isAbort(e)` and stop quietly.
- Passing seconds: the unit is milliseconds (`sleep(1000)` is one second).
- Using a fixed `sleep` to wait for something to happen: wait for the event or the signal instead of guessing a time.
