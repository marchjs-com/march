`configureAppConfig` gives the app config its starting material: the default settings, where the environment layer comes
from, and an optional check that validates the merged result. Call it once at startup, before the first `appConfig()`.
The options are merged into the current ones.

## Parameters

`configureAppConfig(config: Partial<AppConfigOptions>)`:

- `defaults` (`ConfigTree`, default `{}`): the lowest layer, a nested object of settings. Describe every setting
  here so there is always a value to read.
- `env` (`ConfigTree | () => ConfigTree | null`, default `null`): the environment layer. With `null` the config reads the
  JSON in `<meta name="m-config" content='…'>` (invalid JSON is treated as empty). Give an object or a function to read
  something else, for example a global your server renders. It is read once when the config is created.
- `validate` (`(cfg) => string[]`, default none): called with the merged config; return error messages, or `[]`. They are
  shown by `appConfig().errors()` (reactive). The values are still applied.

## How it works

It calls `configManager.configure`: the options are merged and a live config is disposed, so the **remote and override
layers start empty again**. The next `appConfig()` builds a new config with the new options, reading the env layer then.

## Example

```ts
import { configureAppConfig, appConfig } from "march/managers";

configureAppConfig({
  defaults: { api: { baseUrl: "/api" }, limits: { upload: 10 } },
  env: () => (globalThis as { __ENV__?: Record<string, unknown> }).__ENV__ ?? {},   // injected by the server
  validate: (cfg) => ((cfg.limits as { upload: number }).upload > 0 ? [] : ["limits.upload must be > 0"]),
});

appConfig().errors();   // [] while valid (reactive)
```

## Common mistakes

- Replacing the whole `defaults` later with a partial object: it is replaced, not merged, so other defaults vanish.
- Putting secrets into the `<meta>` tag or `defaults`: they ship to every visitor.
- Calling it after `set` or `load`: those layers are reset.
