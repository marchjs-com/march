`locationManager` is the manager object behind `locator()`. It owns the single location instance and its configuration.
App code uses `locator()`, `configureLocation()` and `disposeLocation()`; `locationManager` is for code that needs the manager
itself.

## When to use

- To get a position, watch or measure: `locator()`.
- To change the defaults (`highAccuracy`, `timeout`, `maxAge`): `configureLocation({ highAccuracy: true })`.
- To ask about the manager without creating it: `locationManager.alive()` and `locationManager.config()`.

## How it works

It is a `Manager<Locator, LocationConfig>` produced by `defineManager("location", ...)`:

- `name` — `"location"`; events are `location:position` (`{ lat, lng, accuracy }`), `location:error`
  (`{ status, message }`), `location:watch`, `location:stop`, plus `location:start` / `location:dispose`.
- `get()` — the instance. Creating it asks nothing of the browser; only `locate()` and `watch()` do.
- `alive()` — `true` while it exists.
- `configure(partial)` — merges options and disposes a live instance. Disposing stops any watch and forgets the last
  position, so configure before you start.
- `config()` — options (defaults: `highAccuracy` false, `timeout` 15 000, `maxAge` 60 000). `dispose()` — stop watching
  and forget the instance.

## Example

```ts
import { locationManager, configureLocation, locator, onManager } from "march/managers";

configureLocation({ highAccuracy: true, timeout: 8000 });

locationManager.alive();   // false: no request has been made
locator();                 // creates the manager only
locationManager.config();  // { highAccuracy: true, timeout: 8000, maxAge: 60000 }

onManager("location:position", (m) => console.log("moved", m.detail));
```

## Common mistakes

- Reconfiguring during a `watch()`: the watch stops and the position resets.
- Expecting `locationManager.get()` to prompt for permission. It does not; `locate()` and `watch()` do.
