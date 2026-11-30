`preloadPalette()` downloads the command palette's dialog code ahead of time. To keep the first page load small,
`<CommandPalette />` ships only a small shell (the shortcut and the open state); the search, ranking and dialog come as a
separate chunk that is fetched the first time the palette opens. Preloading fetches that chunk earlier, so the dialog
appears at once when the person finally presses Ctrl+K.

`PaletteButton` already calls it when the pointer enters or the button gets focus. Call it yourself for your own
trigger, or on an idle moment after start.

## Returns

A `Promise` of the view function (the dialog's component). You normally ignore it: `void preloadPalette()`. The same
promise is reused on every call, so calling it repeatedly costs nothing. If the download fails the promise rejects and
the next call tries again.

## Example

```tsx
import { preloadPalette, openPalette } from "march/ui";

// Warm it up when the browser is idle after the first paint
const idle = (globalThis as any).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 2000));
idle(() => { void preloadPalette(); });

function SearchIcon() {
  // Also warm it up on the first hint that the person is about to use it
  return <button onPointerEnter={() => void preloadPalette()} onFocus={() => void preloadPalette()}
    on:click={openPalette}>Search</button>;
}
```

## Common mistakes

- Awaiting it in a click handler to open the palette: `openPalette()` does the loading itself; await only if you need
  the view function.
- Preloading on a slow connection for every visitor: the chunk is only useful to people who open the palette. Prefer
  hover / focus or idle time to an unconditional call at start-up.
