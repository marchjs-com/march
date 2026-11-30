`configManager` is the lifecycle handle of the app config. The config is one shared instance, created lazily on first
use; `configManager` holds it. Application code normally uses `appConfig()` to read and write settings and
`configureAppConfig()` to give the defaults, the environment source and the validator.

## When to use

- Reading and setting values: `appConfig()`. Defaults, `env`, `validate`: `configureAppConfig`.
- Checking whether the config has started, reading the options it was built with, or resetting it in a test:
  `configManager`.

## Members

- `name`: `"config"` (events `config:start`, `config:change`, `config:load`, `config:error`, `config:dispose`).
- `get()`: the instance (what `appConfig()` returns), created now if needed. The env layer is read at this moment.
- `alive()`: whether an instance exists.
- `config()`: the options (`defaults`, `env`, `validate`), not the merged settings. For the settings use
  `appConfig().all()`.
- `configure(partial)`: merge options; a live instance is disposed, and **its remote and override layers are lost**.
- `dispose()`: shut it down; the next `appConfig()` starts with empty remote and override layers.

## Example

```ts
import { configManager, appConfig, configureAppConfig } from "march/managers";

configureAppConfig({ defaults: { theme: "light" } });

appConfig().set("theme", "dark");
console.log(configManager.alive());        // true
console.log(appConfig().get("theme"));     // "dark"

// In a test: start clean
configManager.dispose();
console.log(appConfig().get("theme"));     // "light": the override is gone
```

## Common mistakes

- Mixing up `configManager.config()` (the manager's options) with `appConfig().all()` (the merged settings).
- Calling `configureAppConfig` after the user changed settings: their overrides are dropped.
