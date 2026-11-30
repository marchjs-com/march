`deviceManager` is the handle behind `device()`: the object `defineManager` made for the device service. Day to day you
call `device()` to read things; you reach for `deviceManager` when you need to control the service itself: look at its
config, check whether it has started, restart it, or shut it down in a test.

## When to use

- Reading or changing what counts as a weak device: `deviceManager.config()`, `deviceManager.configure({ lowMemory: 4 })`
  (the same as `configureDevice`).
- Finding out whether the service has started without starting it: `deviceManager.alive()`.
- Stopping its listeners (`deviceManager.dispose()`, the same as `disposeDevice()`).
- Reading device information: **device()** — it is the same as `deviceManager.get()`.

## How it works

It is a `Manager<Device, DeviceConfig>` with `name` `"device"`:

- `get()` returns the `Device` (created on first call, the same as `device()`).
- `alive()` is true after the first `get()` and until `dispose()` or `configure()`.
- `config()` returns `{ lowMemory, lowCores }`: `lowEnd()` is true at or below those limits (defaults 2 GB and 2 cores).
- `configure(partial)` merges into the config and disposes a live instance; the next `device()` call makes a new one
  with the new limits. So configure at startup. The device manager has little state of its own, but anything you held
  from the old instance (a `network()` accessor, a battery reading) belongs to the disposed one: ask `device()` again.
- `dispose()` removes the connection, resolution and battery listeners and clears the feature cache.

## Example

```ts
import { device, deviceManager } from "march/managers";

// our users are on cheap phones: be stricter about what "low end" means
deviceManager.configure({ lowMemory: 4, lowCores: 4 });

console.log(deviceManager.config());   // { lowMemory: 4, lowCores: 4 }
console.log(deviceManager.alive());    // false: nothing has read device() yet

const heavy = !device().lowEnd();      // starts the manager
console.log(deviceManager.alive());    // true

// in a test, start clean
deviceManager.dispose();
```

## Common mistakes

- Calling `deviceManager.get()` where `device()` reads better; they are identical, so prefer the short one.
- Configuring after components have already read `lowEnd()`: they hold values computed with the old limits until
  they read again.
- Expecting `dispose()` to be permanent: the next `device()` call starts the service again.
