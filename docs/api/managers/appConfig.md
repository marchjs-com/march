`appConfig()` returns the app's settings store: the API address, timeouts, feature limits, UI density, anything that is
a setting rather than data. Its point is that a setting can come from several places and the right one must win:
the value in your code, the value the hosting page injects, the value fetched from a server, and a value changed by the
user at run time. `appConfig()` keeps these as **layers**, merges them, lets you read any value by a dotted path
reactively, and tells you which layer a value came from.

## When to use

- Settings that differ per environment (staging vs. production API) or that operations may change without a release.
- Settings the user can change and that should apply at once everywhere (`ui.density`).
- Not for data (use a signal or `db`), and not for secrets: anything here is readable in the browser.
- Switching features on and off per user: `flags()` is built for that (percentages, A/B).

## How it works

Four layers, lowest to highest priority: **default** (`defaults` you configure) < **env** < **remote** < **override**.
Objects are merged deeply; arrays and other values are replaced. So `{ api: { timeout: 5000 } }` in a higher layer
changes only `api.timeout`.

- **env**: the `env` option (an object or a function), or, by default, JSON in
  `<meta name="m-config" content='{"api":{"baseUrl":"https://api.example.com"}}'>`. A meta tag needs no inline script,
  so it works under a strict CSP. It is read once, when the config is created.
- **remote**: `await c.load(fetcher)` runs your function and replaces the whole remote layer with its result. An error
  is published on the manager channel and thrown again.
- **override**: `c.set(path, value)` at run time; `c.reset(path)` removes one override, `c.reset()` all of them.

Reading:

- `get(path, fallback?)` returns the merged value, or `fallback` if the path is missing. It is **reactive**: use it in a
  binding or `effect` and it re-runs when a layer changes.
- `all()` is the merged tree (a computed); `paths()` lists the leaf paths.
- `source(path)` returns `"default" | "env" | "remote" | "override"` (or `undefined`).
- `errors()` (reactive) holds the messages of your `validate(config)` function. Invalid values are still applied: you
  decide what to do with the messages.

Layers are in memory: they are not saved between reloads. Writes publish `config:change`.

## Example

```ts
import { appConfig, configureAppConfig } from "march/managers";
import { net } from "march/net";

configureAppConfig({
  defaults: { api: { baseUrl: "/api", timeout: 30000 }, ui: { density: "comfortable" } },
  validate: (cfg) => (Number((cfg.api as { timeout: number }).timeout) > 0 ? [] : ["api.timeout must be positive"]),
});

const config = appConfig();
await config.load(() => net.get("/config.json"));   // remote layer

config.get("api.baseUrl");                          // "/api" unless a higher layer sets it
config.set("ui.density", "compact");                // override, applies everywhere that reads it
config.source("ui.density");                        // "override"
config.reset("ui.density");                         // back to "comfortable"
```

## Common mistakes

- Expecting `set` to persist: overrides vanish on reload. Save the value yourself (`storage()`) and `set` it at start.
- Calling `configureAppConfig` later: it recreates the config, and the remote and override layers start empty.
- Reading `get(...)` once into a constant: you lose reactivity. Call it inside the binding.
