`disposePermissions()` shuts the permission manager down. The manager exposes each browser permission (location,
notifications, camera, microphone…) as a signal and runs one request flow for all of them. `disposePermissions()` stops
following the browser's permission changes and forgets the states it has read. It returns nothing.

## When to use

- Test clean-up with a faked `navigator.permissions`.
- Re-reading every permission after the user changed site settings: you can also call `permissions().refresh(name)` for
  one permission, which does not discard anything.
- Changing `consent` or `requesters`: **configurePermissions** disposes for you.

## How it works

It marks the instance as stopped and removes the `change` listeners attached to the `PermissionStatus` objects. After that,
queries still in flight finish but their results are ignored. The cached states and pending flags are in the instance,
so they are gone. The browser's real permissions are untouched: nothing is revoked. The next `permissions()` call creates a
new manager, and each `state(name)` starts as `"prompt"` (or `"unsupported"`) and updates when the browser answers.
`location` and `notifications` read this manager through its accessor, so they follow the new one.

## Example

```ts
import { permissions, disposePermissions } from "march/managers";

console.log(permissions().state("camera"));   // "prompt", then updates to what the browser says

disposePermissions();                         // no longer follows changes

// new instance: asks the browser again for each permission that is read
console.log(permissions().state("camera"));
```

## Common mistakes

- Using it to "revoke" a permission: only the user can do that in the browser.
- Reading the state immediately after dispose and trusting it: it begins as `"prompt"` until the query returns.
