`disposeLayers()` shuts the layer manager down. The layer manager is the app's view of open overlays (dialogs, drawers,
popovers): which one is on top, the Escape-to-close order, and the page scroll lock. `disposeLayers()` closes the
layers opened through `layer.open(...)`, releases the scroll lock and stops the Escape handling. It returns nothing.

## When to use

- Test clean-up: a popover or scroll lock left open by one test would affect the next.
- Closing everything in an emergency path (a fatal error screen) in one call.
- Changing `escape` or `keepGutter`: **configureLayers** disposes for you.

## How it works

It removes the capture-phase `Escape` listener from the document, closes every layer in the stack that this manager
opened with `layer.open(...)` (each runs its own close: the element leaves the DOM and its scroll lock is released), sets
the lock count to zero and removes the `overflow` / `padding-inline-end` styles and `data-m-scroll-locked` attribute from
`<html>`, restoring what was there before. Layers opened by other code (a `Dialog`, a toast, a `Portal`) are in the
same stack but are not closed by this call; they handle their own closing. The next `layer.*` call creates a new manager.

## Example

```ts
import { layer, disposeLayers } from "march/managers";

const menu = layer.open("popover", menuEl, { onEscape: () => menu.close() });
const unlock = layer.lockScroll();
console.log(layer.scrollLocked());    // true

disposeLayers();                      // popover closed, scroll unlocked, Escape ignored

console.log(layer.scrollLocked());    // false
unlock();                             // harmless: the count cannot go below zero
```

## Common mistakes

- Using it to close one popover: call that layer's `close()`.
- Expecting open dialogs to close: only layers opened through `layer.open` are closed.
