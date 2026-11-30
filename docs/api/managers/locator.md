`locator()` returns the location manager: the person's geographic position as a signal. It wraps the browser's
Geolocation API, so you get `position()`, `status()` and `error()` that update by themselves, a one-shot `locate()` and a
continuous `watch()`, plus a distance helper. Nothing is requested until you call `locate()` or `watch()`: the browser's
permission prompt appears only then, so call them from a click ("Find stores near me"), not on page load.

## When to use

- "Near me" features: nearest store, weather for the current place, a map centred on the user.
- Follow movement: `watch()` while a delivery or navigation screen is open.
- Distance between two arbitrary points with no user involved: use the `distance(a, b)` function.

## How it works

The manager is a lazily created singleton. It reads `navigator.geolocation`; without it, `status()` is `"unsupported"`.
Before every request it asks the permission manager (`permissions().consented("geolocation")`): if your app has a
consent category that blocks geolocation, the request is not made and the status becomes `"blocked"`. After a request it
refreshes the permission state so other parts of the UI stay in step.

`status()` is one of `"idle"`, `"locating"`, `"watching"`, `"denied"` (the person said no), `"blocked"` (consent), `"unavailable"`,
`"timeout"` and `"unsupported"`. `position()` is `{ lat, lng, accuracy, altitude, heading, speed, at }` or `null`;
`accuracy` is in metres and `heading` and `speed` are filled only while moving. `error()` is the last error message.

## Methods

- `locate(opts?)` — one position. Resolves with the `Position`; rejects with an `Error` whose message is the status
  (`"denied"`, `"timeout"`, `"unavailable"`, `"blocked"`, `"unsupported"`).
- `watch(opts?)` — follow changes; returns `stop()`. If already watching it returns the same stop. A denial ends the watch.
- `stop()`, `watching()`, `position()`, `status()`, `error()` — reactive reads.
- `distanceTo(to, from?)` — metres from the current position (or `from`); `NaN` while there is no position.

Options (`configureLocation` or per call): `highAccuracy` (default false; GPS, slower, more battery), `timeout` (15 000 ms),
`maxAge` (60 000 ms; a cached position this old is accepted).

## Example

```tsx
import { locator } from "march/managers";
import { Button } from "march/ui";

export function NearestStore() {
  const loc = locator();

  async function find() {
    try {
      await loc.locate({ highAccuracy: true });
    } catch {
      // loc.status() says why: "denied", "timeout", ...
    }
  }

  return (
    <div>
      <Button on:click={find} loading={() => loc.status() === "locating"}>Find stores near me</Button>
      <If when={() => loc.position()}>
        <p>{() => { const p = loc.position()!; return `${p.lat.toFixed(3)}, ${p.lng.toFixed(3)} (±${Math.round(p.accuracy)} m)`; }}</p>
      </If>
      <If when={() => loc.status() === "denied"}><p>Location is off for this site.</p></If>
    </div>
  );
}
```

## Common mistakes

- Calling `locate()` on page load: browsers may suppress the prompt or the person denies it; start from a user action.
- Not handling the rejection of `locate()`. Always catch it and show a way forward.
- Forgetting `stop()` for a `watch()` started outside a component: it keeps the GPS on.
