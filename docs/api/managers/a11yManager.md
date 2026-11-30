`a11yManager` is the lifecycle handle behind `a11y`. March's managers (accessibility, announcer, cache, clipboard,
config, consent, commands…) all follow one pattern: a single instance per app, created lazily on first use, shared by
everyone, with a global configuration. `a11yManager` is the object that implements that pattern for accessibility
preferences. Most app code never touches it: it uses `a11y` to read and write preferences and `configureA11y` to set
options.

## When to use

- Reading or changing preferences: use `a11y`, not the manager.
- Setting options at startup: `configureA11y({...})` (a shortcut for `a11yManager.configure`).
- Asking whether the manager has started, reading its resolved configuration, or reaching the raw instance in a test
  or a devtools panel: `a11yManager`.

## How it works

The handle has these members:

- `name`: `"accessibility"`, the name used in manager events (`accessibility:start`, `accessibility:change`,
  `accessibility:dispose`).
- `get()`: the instance, created now if needed. The instance is created in its own reactive root, so it is not tied to
  the component that happened to call it first. `get()` also tracks a version signal, which is why a binding that
  reads through it follows a re-configured instance.
- `alive()`: `true` while an instance exists.
- `config()`: the current configuration merged with the defaults (`defaults`, `storageKey` `"m.a11y"`, `storage`,
  `apply`).
- `configure(partial)`: merges options. If an instance is alive it is disposed (its `<html>` flags removed, the
  `storage` listener detached); the next `get()` builds a new one with the new options.
- `dispose()`: shuts the instance down; the next use starts it again.

## Example

```ts
import { a11yManager, configureA11y } from "march/managers";

// Start-up: keep preferences in memory only (for example in a kiosk) and don't touch <html>
configureA11y({ storage: null, apply: false });

console.log(a11yManager.alive());             // false: nothing has used it yet
a11yManager.get().prefs();                    // creates the instance
console.log(a11yManager.alive());             // true
console.log(a11yManager.config().storageKey); // "m.a11y"
```

## Common mistakes

- Holding on to `a11yManager.get()` in a variable across a `configure` call: that instance is disposed. Call `get()`
  again, or just use `a11y`, which always forwards to the current instance.
- Expecting `configure` to change a live page instantly. It disposes first, so the page returns to the defaults until
  the next use creates the new instance.
