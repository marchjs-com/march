`restoreLayout(raw, defs)` **reads a saved layout** (the JSON from `serialize`) and fits it to the panels the app has
now. It is safe on any input: broken, old or foreign data gives `null`, never an exception. This is what `DockLayout`
does with the value in `storage`.

## When to use

When you load a layout from storage, from a file or from a user import. Also after `fromTree` when panels may be
unknown. If it returns `null`, fall back to a preset or `singleLayout`.

## Parameters

- `raw`: whatever you loaded (`unknown`).
- `defs`: `PanelDef[]`, the panels that exist now (`id`, optional `min` and `place`).

## Returns

A new, normalized `DockTree` or `null`. It returns `null` when `raw` is not an object, its `v` is not `LAYOUT_V`, or
nothing usable is left. While reading: panels not in `defs` are dropped, a panel that appears twice is kept once, groups
left empty disappear, a missing or invalid weight becomes an equal share, `px` is kept only when positive, depth beyond
12 levels is cut, and node ids are **issued again** (the saved ids are not kept). Panels in `defs` that the saved
layout lacks are added with `addMissing`, at their `place`.

## Example

```ts
import { restoreLayout, singleLayout, type PanelDef } from "march/app-ui";

const defs: PanelDef[] = [
  { id: "files" },
  { id: "editor" },
  { id: "console", place: { near: "editor", zone: "bottom", size: 0.3 } },
];

const raw = JSON.parse(localStorage.getItem("layout") ?? "null");
const layout = restoreLayout(raw, defs) ?? singleLayout(defs, "editor");
```

## Common mistakes

- Skipping the `null` fallback.
- Keeping ids from a previous layout: look nodes up again after restoring.
- Passing `defs` without all current panels: the missing ones would be dropped.
