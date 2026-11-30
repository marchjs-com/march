`disposeAppConfig()` shuts the config manager down. The config manager holds the app's settings in layers (defaults,
environment, remote, runtime overrides) and answers `appConfig().get("api.baseUrl")`. `disposeAppConfig()` throws the
instance away and returns nothing.

## When to use

- Test clean-up: each test starts with a fresh config.
- Starting over after a bad remote load, without a page reload.
- Changing `defaults`, `env` or `validate`: **configureAppConfig** disposes for you.

## How it works

The config instance has no listeners or timers, so there is nothing to detach; what matters is what is **forgotten**.
The remote layer (what `load()` fetched) and every runtime override (`set()`) live only in the instance, so they
disappear. The `defaults`, `env` and `validate` you gave to `configureAppConfig` stay in the manager's config, so
the next `appConfig()` rebuilds the defaults layer and re-reads the `<meta name="m-config">` environment layer.
Anything holding the old `AppConfig` object keeps seeing its last values and no longer follows changes: ask
`appConfig()` again instead of caching it.

## Example

```ts
import { appConfig, configureAppConfig, disposeAppConfig } from "march/managers";

configureAppConfig({ defaults: { ui: { density: "comfortable" } } });
appConfig().set("ui.density", "compact");
console.log(appConfig().source("ui.density")); // "override"

disposeAppConfig();

console.log(appConfig().get("ui.density"));    // "comfortable": the override is gone, defaults stay
```

## Common mistakes

- Expecting overrides to survive: they are held in memory only.
- Disposing before the remote config arrives, then wondering why the layer is empty: call `load()` again.
