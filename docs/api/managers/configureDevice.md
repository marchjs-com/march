`configureDevice` sets the two thresholds the device manager uses to decide whether a phone or laptop counts as "low
end". The device manager (`device()`) reports what the hardware and the browser can do: touch points, memory, CPU
cores, pixel ratio, network quality, battery and a list of supported features. `lowEnd()` turns the memory and core
numbers into one yes/no answer, and this function decides where that line is.

## When to use

- You use `device().lowEnd()` to switch off heavy effects, and the built-in limit (2 GB or 2 cores) does not match
  your app. A 3D editor may want to call a 4 GB phone "low end"; a text app may not care.
- You do not need it for `slowNetwork()`, `supports()`, `battery()` or any other method: they have no options.
- For layout signals (breakpoints, dark mode, pointer type) use `viewport()` instead; the device manager answers "can
  this machine do the heavy thing", the viewport manager answers "how big is the screen".

## How it works

Every manager in March is one app-wide instance created on first use. `configureDevice(config)` merges your values
into the current options and then disposes the live instance (its listeners are removed). The next `device()` call
creates a fresh instance with the new options. Call it once, at start-up, before the first `device()`.

## Parameters

- `config.lowMemory` — number of GB. `lowEnd()` is `true` when the browser reports at most this much memory
  (`navigator.deviceMemory`). Default `2`. Browsers that do not report memory (Firefox, Safari) never trigger it.
- `config.lowCores` — number of CPU cores. `lowEnd()` is `true` when `navigator.hardwareConcurrency` is at most this.
  Default `2`.

Both fields are optional; you pass only what you change. Either condition alone is enough to make `lowEnd()` true.

## Returns

Nothing (`void`).

## Example

```ts
import { configureDevice, device } from "march/managers";

// Treat anything up to 4 GB as low end for this heavy 3D app
configureDevice({ lowMemory: 4 });

const quality = () => (device().lowEnd() ? "low" : "high");
```

## Common mistakes

- Calling it after a component already stored `const d = device()`. That variable still points at the disposed
  instance; read `device()` where you need it instead of keeping the object.
- Expecting `lowEnd()` to be true on Safari or Firefox: they hide `deviceMemory`, so only the core count can trigger it.
