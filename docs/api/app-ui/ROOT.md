`ROOT` (`"@root"`) is a special **drop target id** that means "the whole workspace" instead of one tab group. Dropping a
panel on `ROOT` with a side zone docks it to the outer edge of the entire layout, as a new full-height column or
full-width band, not inside any group.

## When to use

It appears in two places. `hitTest` returns `{ target: ROOT, zone }` while the pointer is in the thin band at the
outer edge of the area. You pass `ROOT` as the `target` of `movePanel` to dock there. Use it in your own drag UI or a
"dock to the edge" command; a normal group has an id like `"g3"`, which can never equal `"@root"`.

## Value

The string `"@root"`.

## Example

```ts
import { movePanel, ROOT, hitTest } from "march/app-ui";

// Dock "console" along the bottom edge of the whole workspace.
const next = movePanel(layout, "console", ROOT, "bottom");

// The same target arrives from a drag:
const hit = hitTest(rects, pointerX, pointerY);
if (hit?.target === ROOT) {
  console.log("dropping on the outer", hit.zone, "edge");
}
```

## Common mistakes

- Using zone `"center"` with `ROOT`: it is treated as `"right"`.
- Using `ROOT` when the layout is one group with one panel: `movePanel` returns the layout unchanged.
- Hard-coding `"@root"`: use the constant.
