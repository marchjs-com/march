`disposeLocation()` shuts the location manager down. The location manager gives the user's position as a signal and only
asks the browser when you call `locate()` or `watch()`. `disposeLocation()` stops any live watch and forgets the last
position. It returns nothing.

## When to use

- Ending a "follow me" screen for good: the GPS stops, which saves battery.
- Test clean-up with a faked `navigator.geolocation`.
- Changing `highAccuracy`, `timeout` or `maxAge`: **configureLocation** disposes for you.

## How it works

Its dispose is the same as `stop()`: when a watch is running it calls `clearWatch`, resets the status to `"idle"` and
reports `location:stop`. The last `position()`, `error()` and `status()` live in the instance and are gone with it.
It does not revoke the browser permission: the user's "allow" stays, so the next `locate()` works without a prompt.
A `locate()` already waiting for a fix is not cancelled by the browser API and resolves on the old instance. The
next `locator()` call creates a new manager with the status `"idle"`, or `"unsupported"` where there is no geolocation.

## Example

```ts
import { locator, disposeLocation } from "march/managers";

const loc = locator();
const stop = loc.watch();             // from a click handler
console.log(loc.watching());          // true

disposeLocation();                    // GPS watch cleared

console.log(locator().position());    // null: nothing remembered
stop();                               // harmless
```

## Common mistakes

- Calling it to "ask again for permission": the browser keeps the choice; the user changes it in site settings.
- Expecting the last position to stay: it is forgotten; store it yourself if the app needs it.
