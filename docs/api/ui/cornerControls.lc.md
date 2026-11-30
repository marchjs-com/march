`cornerControls(corner?)` returns the DOM element of one page corner, the fixed box that page-wide controls are stacked
in. If the corner exists and is in the document (because you rendered `CornerControls` or something was already
added), you get that element. Otherwise it creates one, puts it into a page layer (above the
content, below dialogs) and remembers it, so every later call and every `addCornerControl` share it.

## When to use

Most code never needs the element: `addCornerControl(corner, node, order)` places a control and keeps the order for
you. Reach for `cornerControls` when you need the element itself, for example to measure the corner (to keep a sticky
footer clear of it), to observe how many controls it holds, or in tests. `useLayout().region(corner)` inside a `Layout`
returns the same element.

## Parameters

- `corner` — `"top-start"`, `"top-end"`, `"bottom-start"` or `"bottom-end"` (default). See `CORNERS`.

## Returns

The corner `HTMLElement`: `<div class="m-corner m-corner-<corner>" data-corner="<corner>" role="group"
aria-label="Page controls">`. It is `position: fixed`, hidden while empty and when printing.

## Example

```tsx
import { onCleanup } from "march";
import { cornerControls, addCornerControl, Button } from "march/ui";

function HelpCorner(props: { onHeight: (px: number) => void }) {
  addCornerControl("bottom-end", <Button shape="pill">Help</Button>, 10);
  // report the corner's height so a sticky footer can leave room for it
  const el = cornerControls("bottom-end");
  const ro = new ResizeObserver(() => props.onHeight(el.offsetHeight));
  ro.observe(el);
  onCleanup(() => ro.disconnect());
  return null;
}
```

## Common mistakes

- Appending children with `el.appendChild(node)`: it works, but the node gets no `order` (treated as `0`) and no
  cleanup. Use `addCornerControl`, which does both.
- Keeping the element across a `CornerControls` mount: rendering `CornerControls` replaces the corner element, so a
  reference taken earlier points to a removed element. Call `cornerControls()` again when you need it.
