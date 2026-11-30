`configureLocation` sets the default accuracy, waiting time and cache age for reading the person's position. The location
manager (`locator()`) wraps the browser's geolocation: it holds the last position as a signal, a status, and an error,
and gives you `locate()` for one fix, `watch()` to follow movement and `distanceTo()` for a distance in metres. It asks
for nothing until you call `locate()` or `watch()`.

## When to use

- You need GPS-level accuracy (`highAccuracy: true`) for a map or a delivery app, or you want a shorter wait.
- A single call needs different values: pass them to `locate(opts)` / `watch(opts)` instead; no reconfigure needed.

## How it works

`configureLocation(config)` merges the options and disposes the live manager (a running watch is stopped, the saved
position is forgotten). The next `locator()` call builds a new instance. Position requests still go through the
permission manager: if a consent category is attached to `geolocation` and the person has not agreed, `locate()`
rejects with `"blocked"` and the browser does not even ask.

## Parameters

- `config.highAccuracy` — `true` asks for GPS where available: more precise, slower, more battery. Default `false`.
- `config.timeout` — ms to wait for a fix before giving up with status `"timeout"`. Default `15000`.
- `config.maxAge` — a cached position up to this many ms old is accepted instead of measuring again. Default `60000`.

## Returns

Nothing (`void`).

## Example

```tsx
import { configureLocation, locator } from "march/managers";

configureLocation({ highAccuracy: true, timeout: 10_000, maxAge: 0 });

// Must start from a click: browsers ignore prompts without a user action
const find = async () => {
  const p = await locator().locate();
  console.log(p.lat, p.lng, locator().distanceTo({ lat: 41.01, lng: 28.97 }));
};
```

## Common mistakes

- Calling `locate()` on page load: the browser prompt is blocked or ignored; call it from a click.
- Setting `maxAge: 0` while watching a moving user on a slow device: every update waits for a fresh fix.
- Reconfiguring during a watch: it stops silently; start it again.
