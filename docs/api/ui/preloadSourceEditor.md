`preloadSourceEditor()` starts loading the code engine that `SourceEditor` uses, before any editor needs it. The engine
is a chunk of its own (about 220 KB gzip), fetched once per page; every `SourceEditor` on the page waits for the same
promise. Call it where you can guess that an editor is coming: when the pointer rests on a "Open in editor" button, when
the browser is idle after the first screen, or when a route that shows an editor is prefetched. It returns that promise,
so you can also await it before you show a dialog with an editor in it.

```tsx
import { preloadSourceEditor, SourceEditor } from "march/ui";

<Button onPointerEnter={() => preloadSourceEditor()} onClick={() => $open = true}>Edit the config</Button>
<If when={$open}><SourceEditor bind:value={$config} language="json" /></If>
```

## When to use

- A page where an editor appears after a click: start the download on hover so it opens at once.
- Not needed when the editor is on the page anyway: `SourceEditor` loads the engine itself when it comes into view
  (`eager` loads it at once).

## How it works

The first call starts the dynamic import of the engine and keeps the promise; later calls (and the editors) return the
same promise, so nothing is fetched twice. A failed load is reported by the editors that wait for it (their place shows
"The code editor could not be loaded.").
