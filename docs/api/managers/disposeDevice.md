`disposeDevice()` shuts the device manager down. The device manager reports what the machine can do (network quality,
battery, memory, supported features). `disposeDevice()` removes its browser listeners and forgets the instance. It
returns nothing.

## When to use

- Test clean-up, especially when a test fakes `navigator.connection` or `getBattery` and the next test must not see it.
- Changing `lowMemory` or `lowCores`: **configureDevice** does it for you.
- Ending an embedded app on a long-lived page.

## How it works

It removes the `change` listener on `navigator.connection`, the resolution (`devicePixelRatio`) media-query listener,
and the battery `levelchange` / `chargingchange` listeners, and clears the feature cache used by `supports(...)`. The
next `device()` call starts a new instance that reads everything again, so values you cached from the old instance
(`network()`, `pixelRatio()`) stop updating while the new accessors work. `battery()` starts listening again only when it
is read.

## Example

```ts
import { device, disposeDevice } from "march/managers";

// a test fakes a slow connection
Object.defineProperty(navigator, "connection", { value: { effectiveType: "2g" }, configurable: true });
console.log(device().slowNetwork());   // true

delete (navigator as any).connection;
disposeDevice();                       // the new instance re-reads the browser

console.log(device().slowNetwork());   // false
```

## Common mistakes

- Holding `const d = device()` across a dispose: it keeps stale values. Call `device()` where you use it.
- Expecting it to clear anything visible: it only detaches listeners.
