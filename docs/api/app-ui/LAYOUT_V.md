`LAYOUT_V` is the **version number of the saved layout format**, currently `1`. Every `DockTree` carries it in its `v`
field, and `restoreLayout` accepts a saved layout only if its `v` equals this constant.

## When to use

You rarely read it. It matters when you store layouts yourself (a database, a file, the `persist` key of `DockLayout`):
a layout written by an older or newer March with a different `v` is **ignored** by `restoreLayout` (it returns `null`)
and `DockLayout` falls back to its default layout. That is deliberate: a changed format must not half-load.

## Value

A number, `1`. It changes only when the tree format changes in a way old data cannot be read.

## Example

```ts
import { LAYOUT_V, restoreLayout, serialize } from "march/app-ui";

const json = JSON.stringify(serialize(layout)); // { v: 1, seq, max, root }

const raw = JSON.parse(json);
if (raw.v !== LAYOUT_V) {
  console.warn("saved layout is from another version, using the default");
}
const again = restoreLayout(raw, panelDefs); // null when the version does not match
```

## Common mistakes

- Writing `v: 1` by hand in your own layouts: use `LAYOUT_V` or `fromTree` so it follows the format.
- Expecting migration: other versions are not converted, they are dropped.
