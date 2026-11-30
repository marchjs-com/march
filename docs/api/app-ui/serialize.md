`serialize(layout)` returns a layout as **plain JSON data**, ready to store: a deep copy of `{ v, seq, max, root }` with
nothing else in it. `DockLayout` writes this under `<persist>:layout`.

## When to use

Before saving a layout to `localStorage`, a file, a database or a URL, and for a "save this layout as..." feature. The
way back is `restoreLayout`.

## Parameters

- `layout`: the `DockTree`.

## Returns

A new `DockTree` object that shares nothing with the original, so later edits to either do not affect the other. It
contains only numbers, strings, booleans, `null` and arrays and objects of those, so `JSON.stringify` works.

## Example

```ts
import { serialize, restoreLayout } from "march/app-ui";

const text = JSON.stringify(serialize(layout));
localStorage.setItem("my-layout", text);

// next visit
const saved = JSON.parse(localStorage.getItem("my-layout") ?? "null");
const back = restoreLayout(saved, panelDefs) ?? defaultLayout;
```

## Common mistakes

- Saving the layout without restoring through `restoreLayout`: the saved data may name panels that no longer exist.
- Storing derived pixel rectangles: only the tree is saved; pixels are recomputed.
