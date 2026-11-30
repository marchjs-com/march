`openSheet(render, options, scope)` is the internal function that `openDrawer()` and `openDialog({ kind: "drawer" })`
run once the Drawer module has loaded. It opens one `<Drawer>` with the same promise contract as `openDialog()`. It is
exported from the Drawer module only so the dialog module can reach it through a lazy `import()`; app code should
call **`openDrawer()`** instead, which picks the overlay scope for you and keeps the Drawer code out of the first load.

## How it works

It creates a new reactive root holding an `open` signal set to `true` and renders a Drawer with the options mapped
from `DialogOptions`: `side`, `size`, `title`, `footer(close)`, `dismissable`, `class`, `closeButton`, `closeLabel`,
`motion` (`"none"` turns the slide off; any other value slides). The Drawer's own options (`snapPoints`, `snap`,
`onSnap`, `modal`, `dragToClose`, `handle`, `handleLabel`) are passed through unchanged. The content is created by `render(close)` when the
panel is built. `close(value)` sets `open` to `false` and resolves the promise at once; the drawer then slides out, and
the root is disposed in a microtask after the panel has left the document. Escape, the scrim, the × and a drag past the
edge resolve `dismissValue`.

## Parameters

- `render(close)` — returns the content.
- `options` — a `DialogOptions` object (see `openDialog()`).
- `scope` — the overlay scope element to open in, or `null` for the whole page. `openDrawer()` passes the caller's
  nearest `<OverlayScope>` here.

## Returns

`Promise<unknown>`: the value given to `close`, or `dismissValue`.

## Example

```tsx
import { openDrawer, Button } from "march/ui";

// app code: use openDrawer, which loads the Drawer module and calls openSheet for you
const tag = await openDrawer<string>((close) =>
  <div class="tags">
    <Button block on:click={() => close("bug")}>Bug</Button>
    <Button block on:click={() => close("feature")}>Feature</Button>
  </div>,
  { side: "end", size: "sm", title: "Add a tag" },
);
```

## Common mistakes

- Importing `openSheet` directly to skip the lazy load: it bundles the Drawer code into your first load and you must
  find the scope yourself. Call `openDrawer()`.
