`setThrottleScope(scope)` limits the throttle to some of the page's code. By default every `fetch` of the page is
slowed. With a scope, only calls the scope recognises are slowed; the rest of the page keeps its real network. This is
how MarchIDE slows the preview it draws into the same document without making the IDE itself slow.

## Parameters

- `scope` — a `CallScope`, `(stack: string) => boolean`, or `null`. The function receives the JavaScript call stack of
  the request being made and returns `true` when this call belongs to the code to be slowed. `null` removes the scope:
  every call is throttled again.

## How it works

On each request the throttle builds `new Error().stack` and passes it to your function, so you can recognise the caller
by the files in its stack: `(stack) => /blob:/.test(stack)` means "code loaded from a `blob:` module". The check is
made when the request starts; it applies to `fetch`, `XMLHttpRequest` and `throttledImport`. The scope is global state:
`<NetworkThrottle scope={…} />` sets it while the panel is mounted and restores the previous one when it goes away.
`getThrottleScope()` reads it.

Keep the function cheap and free of side effects: it runs on every request.

## Example

```ts
import { installThrottle, setThrottle, setThrottleScope } from "march/ui";

const uninstall = installThrottle();
// Only code that comes from the preview's blob: modules is slowed; the host app keeps full speed
setThrottleScope((stack) => stack.includes("blob:"));
setThrottle({ down: 400, up: 400, latency: 2000 });

// later
setThrottleScope(null);   // everything is slowed again
```

## Common mistakes

- A scope that matches nothing (a stack format differs between browsers, minified code has other file names): nothing
  is slowed and it looks as if the throttle does not work. Log `new Error().stack` in the code you want to match.
- Calls made after an `await` from a callback queued by the host may carry the host's stack, not the preview's.
- Setting it before `installThrottle()` is fine, but without `installThrottle()` nothing is wrapped at all.
