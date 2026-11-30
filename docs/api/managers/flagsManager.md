`flagsManager` is the manager object behind `flags()`. It owns the one feature-flag instance of the app and its
configuration. App code almost always uses `flags()`, `configureFlags()` and `disposeFlags()`; `flagsManager` is for code
that needs the manager itself: checking whether it was started, reading its config, or handing it to generic tooling.

## When to use

- To read flags, use `flags()`; to set rules, use `configureFlags(...)`.
- Use `flagsManager` to ask about the manager, not about a flag: `flagsManager.alive()` tells whether an instance exists
  without creating one (calling `flags()` would create it), `flagsManager.config()` returns the current rules.
- To write your own manager with the same shape, see `defineManager`, which produced this object.

## How it works

It is a `Manager<Flags, FlagsConfig>` made by `defineManager("flags", ...)`:

- `name` — `"flags"`, also the prefix of its events (`flags:exposure`, `flags:change`, `flags:load`).
- `get()` — the instance, created on the first call. `flags()` is exactly this.
- `alive()` — `true` while an instance exists.
- `configure(partial)` — merges options (`flags`, `user`, `overrideKey`) into the config; a live instance is disposed and
  the next `get()` creates one with the new config. Note the merge is shallow: passing `flags` replaces the whole rules map.
- `config()` — the current config (defaults merged with what you set).
- `dispose()` — drops the instance; the next `get()` starts again.

## Example

```ts
import { flagsManager, configureFlags, flags } from "march/managers";

configureFlags({ flags: { beta: false } });

flagsManager.alive();          // false: nothing has read a flag yet
flags().on("beta");            // creates the instance
flagsManager.alive();          // true
Object.keys(flagsManager.config().flags); // ["beta"]
```

## Common mistakes

- Calling `flagsManager.get()` just to check whether it is running; that starts it. Use `alive()`.
- Configuring `flags` with only the new rule and expecting the old ones to stay: the whole `flags` map is replaced.
