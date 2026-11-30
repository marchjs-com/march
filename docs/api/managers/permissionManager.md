`permissionManager` is the lifecycle handle of the permission manager, the object behind `permissions()`. Use
`permissions()` to read states and ask the user; use this handle to inspect or reset the manager. Most apps only touch it
in tests or on sign-out.

## When to use

- Reading and requesting permissions: `permissions()`.
- Setting options: `configurePermissions({ consent, requesters })`, which is `permissionManager.configure(...)`.
- Checking, inspecting or stopping the manager: `alive()`, `config()`, `dispose()`.

## Members

- `name`: `"permission"`, the prefix of its events (`permission:change`, `permission:request`, `permission:result`).
- `get()`: the instance, created on the first call; bindings that read through it follow a re-configured instance.
- `alive()`: whether an instance exists.
- `config()`: the current options.
  - `consent`: map from a permission name to a consent category that must be granted before the permission is asked for
    (default `{}`: none). Example `{ geolocation: "preferences" }`.
  - `requesters`: map from a permission name to your own `() => Promise<PermissionState>` that replaces or adds a request
    flow (default `{}`).
- `configure(partial)`: merges options (the maps are replaced as a whole, not merged key by key), disposes the live
  instance; the next `get()` builds a new one. Cached states are forgotten and queried again.
- `dispose()`: stops following the browser's permission status objects.

## Example

```ts
import { permissionManager, configurePermissions, permissions } from "march/managers";

// Your own flow for a permission the manager does not know, e.g. a native bridge.
configurePermissions({
  requesters: { "bluetooth": async () => ((await myBridge.askBluetooth()) ? "granted" : "denied") },
});

console.log(permissionManager.config().requesters.bluetooth !== undefined); // true
console.log(permissionManager.alive());                                     // false until first use
permissions().state("camera");
console.log(permissionManager.alive());                                     // true
```

## Common mistakes

- Calling `configurePermissions` twice with different `consent` maps and expecting a merge: the second map replaces the
  first.
- Holding `permissions()` in a variable across a re-configure: read it again.
