`layerManager` is the manager object behind `layer`. It owns the single layer-stack instance (the Escape listener and the
scroll lock) and its configuration. App code uses `layer`, `configureLayers()` and `disposeLayers()`; `layerManager` is for
code that needs the manager itself.

## When to use

- To open layers, read the stack or lock scroll: `layer`.
- To turn off the Escape handler or the scrollbar gutter: `configureLayers({ escape: false, keepGutter: false })`.
- To ask about the manager without starting it: `layerManager.alive()` and `layerManager.config()`.

## How it works

It is a `Manager<Layers, LayerConfig>` produced by `defineManager("layer", ...)`:

- `name` — `"layer"`; events are `layer:open`, `layer:close`, `layer:escape` and `layer:scroll-lock` (`{ locked }`), plus
  `layer:start` / `layer:dispose`. All layers opened through the manager emit them, so a log or an analytics hook can follow.
- `get()` — the instance, created on first call. `alive()` — `true` while it exists.
- `configure(partial)` — merges `escape` (default true) and `keepGutter` (default true) and disposes a live instance.
- `config()` — the options. `dispose()` — remove the Escape listener, close every layer the manager opened with
  `layer.open`, set the lock count to 0 and restore `<html>`'s overflow and padding. Layers opened by `Dialog` or `Portal`
  belong to those components and are not closed by it.

## Example

```ts
import { layerManager, configureLayers, layer, onManager } from "march/managers";

configureLayers({ keepGutter: false }); // do not pad for the scrollbar

layerManager.alive();                    // false until something touches `layer`
layer.modal();                           // starts it
layerManager.config().escape;            // true

onManager("layer:*", (m) => console.log(m.topic, m.detail));
```

## Common mistakes

- Reconfiguring while overlays are open: the instance is rebuilt, the layers it opened are closed and the Escape listener
  is replaced.
- Using `layerManager.get()` to check if it runs; that starts it. Use `alive()`.
