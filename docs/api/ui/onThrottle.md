`onThrottle(fn)` subscribes to the throttle. Your function is called with no arguments every time something changes:
the network profile (`setThrottle`), the list of requests (a request starts, gets its first byte, receives data,
finishes, or the list is cleared). It is how `<NetworkThrottle />` keeps its gauge and waterfall current, and how you
build your own view of the throttle.

## Parameters

- `fn` — `() => void`. It receives nothing: read what you need with `getThrottle()` and `throttleRequests()`.

## Returns

An unsubscribe function. Call it when you no longer need updates. The listener is not attached to a component owner, so
inside a component register it with `onCleanup(onThrottle(...))`.

## How it works

Notifications are synchronous and can be frequent: while a body streams, each 8 KB piece notifies. If your work is
costly (rendering a table), batch it as the panel does: remember that a change happened and update at most every few
tens of milliseconds.

## Example

```tsx
import { onCleanup } from "march";
import { onThrottle, throttleRequests, getThrottle, throttleLabel } from "march/ui";

function NetStatus() {
  let $label = throttleLabel(getThrottle());
  let $count = throttleRequests().length;
  // Update two signals on every change; unsubscribe when this component goes away
  onCleanup(onThrottle(() => {
    $label = throttleLabel(getThrottle());
    $count = throttleRequests().length;
  }));
  return <small>{$label} · {$count} requests</small>;
}
```

## Common mistakes

- Not unsubscribing: the closure stays in memory for the life of the page.
- Calling `setThrottle()` inside the listener without a guard: it notifies again and loops.
