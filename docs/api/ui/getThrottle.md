`getThrottle()` returns the network the throttle is set to right now, as a `NetProfile` object. It is the read side of
`setThrottle()`: the NetworkThrottle panel, a status bar or a test can ask "what network are we pretending to be on?"
without keeping any state of their own.

## When to use

- To show or log the current network (`throttleLabel(getThrottle())`, or your own text).
- To save the user's choice (in `localStorage`, in the URL) and put it back later with `setThrottle()`.
- To react to changes, combine it with `onThrottle()`, which tells you when to read again.

## Returns

A `NetProfile`: `{ offline?, down?, up?, latency? }`. `down` and `up` are bandwidths in kbit/s (`null` or missing means
no limit), `latency` is milliseconds added to every request, `offline: true` makes every request fail. An empty object
`{}` means "no limit". The state lives on `globalThis` (one per window), so the page's March and a preview's March see
the same value.

The returned object is the live state: do not change its fields. Copy it (`{ ...getThrottle(), latency: 300 }`) and
pass the copy to `setThrottle()`.

## Example

```ts
import { getThrottle, setThrottle, onThrottle, throttleLabel } from "march/ui";

// Remember the chosen network between visits
const saved = localStorage.getItem("net");
if (saved) setThrottle(JSON.parse(saved));
const stop = onThrottle(() => {
  localStorage.setItem("net", JSON.stringify(getThrottle()));
  console.log("network is now", throttleLabel());
});
```

## Common mistakes

- Mutating the result (`getThrottle().latency = 500`): nothing is notified and the panel does not update. Call
  `setThrottle({ ...getThrottle(), latency: 500 })`.
- Expecting a reactive read. `getThrottle()` is a plain function, not a signal; subscribe with `onThrottle()` or pass a
  signal to `<NetworkThrottle value={…} />`.
