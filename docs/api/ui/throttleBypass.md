`throttleBypass(fn)` runs `fn` with the throttle switched off for that call. Requests that `fn` starts go through at
full speed, are not recorded in `throttleRequests()`, and never fail because the profile is offline. Use it for a
tool's own traffic that must not be slowed: a developer tool that loads its own data, an editor that saves, a health
check that tells the user the network is "offline".

## Parameters

- `fn` — `() => T`. Called immediately.

## Returns

Whatever `fn` returns (`T`).

## How it works

It increments a counter, calls `fn`, and decrements the counter in a `finally`, so an exception still turns the throttle
back on. Only the **synchronous** part of `fn` is covered. The check happens when a request starts, so a `fetch(...)`
called directly in `fn` is bypassed, but a request that `fn` starts later (after an `await`, in a timer or an event
handler) is throttled normally. If you need several awaited requests unthrottled, start them all synchronously inside
`fn` (collect the promises) or use the page's real `fetch`.

## Example

```ts
import { throttleBypass } from "march/ui";

// The tool's own manifest must load instantly even on "Slow 3G"
const manifestPromise = throttleBypass(() => fetch("/tool/manifest.json").then((r) => r.json()));

// Start two requests at once; both skip the throttle
const [a, b] = throttleBypass(() => [fetch("/tool/a.json"), fetch("/tool/b.json")]);
```

## Common mistakes

- Wrapping an async function and expecting the work after its first `await` to be unthrottled: it is not. Only calls
  made while `fn` is running synchronously are bypassed.
- Using it to "turn the throttle off" for the app: use `setThrottle(null)` for that.
