`installThrottle()` wraps the page's `fetch` and `XMLHttpRequest` so that the network profile set with `setThrottle()`
takes effect. Until it is called, the profile is only a number in memory: requests still run at full speed. A mounted
`<NetworkThrottle />` calls it for you and undoes it when it is removed; call it yourself when you want the throttle
without the panel (tests, a hidden developer menu).

## When to use

- You use `setThrottle()` from code and no `<NetworkThrottle />` is on screen.
- A test needs a slow or offline network for one scenario.

If the panel is on screen you do not need it.

## How it works

The first call replaces `globalThis.fetch` and the `open` / `send` methods of `XMLHttpRequest`. The replacement checks,
per request, whether it should be throttled: not inside `throttleBypass()`, the profile limits something, and the call
is inside the scope set with `setThrottleScope()` (no scope: every call). If yes, the request goes through
`throttledFetch` (waits latency plus upload time, then streams the body at the incoming speed) or its XHR twin; if not
it goes to the real function untouched. Requests are recorded for `throttleRequests()`.

Installs are counted. Calling it twice wraps once; the real functions come back only when every returned uninstall
function has been called. Each uninstall function is safe to call more than once.

## Returns

An uninstall function `() => void`.

## Example

```ts
import { installThrottle, setThrottle, throttleRequests } from "march/ui";

const uninstall = installThrottle();
setThrottle({ latency: 800, down: 1000 });
await fetch("/api/items");                      // takes at least 800 ms
console.log(throttleRequests().at(-1)?.status); // 200
uninstall();                                    // fetch is the browser's again
```

## Common mistakes

- Never calling the uninstall function in a test: the next test still has a wrapped `fetch`.
- Expecting images, stylesheets and fonts to slow down: only `fetch`, `XMLHttpRequest` and the module / chunk loaders
  (`throttledImport`, `throttledLoad`) are covered.
- Replacing `fetch` after installing (a mocking library): your replacement takes over and the throttle is bypassed.
