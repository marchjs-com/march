`presetLayout(preset, defs)` builds a layout from a **named preset** and fits it to the panels at hand. It is
`fromTree(preset.tree())` followed by `restoreLayout`, so panels the preset names but the app lacks drop out and panels
the preset forgot are added at their `place`.

## When to use

To start a layout from a preset or to switch presets at run time (`DockLayout` does so for the "Layout: ..." menu and
commands and for `DockApi.preset`).

## Parameters

- `preset`: a `Preset` (`{ title, tree }`; `tree` is a function that returns `row`/`col`/`tabs`), or `undefined`.
- `defs`: `PanelDef[]`, the panels that exist now.

## Returns

A new `DockTree`, or `null` when `preset` is `undefined` (an unknown name looked up in a record) or nothing usable
remains. `preset.tree()` runs on each call, so a preset can build fresh data.

## Example

```ts
import { presetLayout, row, col, tabs, type Preset, type PanelDef } from "march/app-ui";

const presets: Record<string, Preset> = {
  focus: { title: "Focus", tree: () => tabs(["editor", "console"]) },
  wide: { title: "Wide", tree: () => row([0.2, tabs("files")], [0.8, col([0.7, tabs("editor")], [0.3, tabs("console")])]) },
};
const defs: PanelDef[] = [{ id: "files" }, { id: "editor" }, { id: "console" }];

const layout = presetLayout(presets["wide"], defs); // null if the name is wrong
```

## Common mistakes

- Not handling `null` for a name that may not exist.
- Writing `tree` as a value, not a function.
