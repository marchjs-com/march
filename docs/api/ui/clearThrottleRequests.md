`clearThrottleRequests()` empties the list of requests the throttle remembers (the one `throttleRequests()` returns and
the waterfall of `<NetworkThrottle />` draws) and tells every `onThrottle()` listener. It is what the panel's trash
button calls.

## When to use

- Before a measurement or a test scenario, so `throttleRequests()` holds only the requests of that run.
- A "Clear" button in your own request log.

It changes only the log. Requests still in flight keep running and are still paced; the throttle itself (the network
profile) is untouched, use `setThrottle(null)` for that.

## Returns

Nothing (`void`).

## Example

```ts
import { clearThrottleRequests, throttleRequests, onThrottle } from "march/ui";

// A tiny request counter that resets with a button
const stop = onThrottle(() => { counter.textContent = String(throttleRequests().length); });
clearButton.addEventListener("click", clearThrottleRequests);   // the counter shows 0 right away
```

## Common mistakes

- Expecting it to cancel requests or reset the network: it only forgets the log.
- A request that was in flight when you cleared it can no longer be found in the list, but when it finishes it updates
  its own record, which is not shown any more.
