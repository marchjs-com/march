`DockLayout` is an IDE-style workspace: several **panels** (a file tree, an editor, a console, an inspector) arranged
in resizable areas that the user can rearrange. Panels live in **tab groups**; groups sit in rows and columns. The user
drags a tab to the side of a group to split it, onto its centre or between its tabs to join it, or to the outer edge of
the whole workspace to dock it there. Closing a group never throws it away: it folds into a thin **strip** and gets its
old size back when opened. The layout is plain JSON, so it can be saved, restored and shared.

## When to use

Use it for tools where the user owns the arrangement: editors, dashboard builders, admin consoles. For a fixed
two-pane split use `Splitter`; for plain tabs use `Tabs`. For app-level code that edits the layout
without a DOM (tests, servers, your own UI) use the tree functions of `march/app-ui` (`movePanel`, `collapseGroup`, ...).

## How it works

You give `panels`: each has an `id`, a `title` and a `content` function. **`content` runs once** and the result is
kept: a panel is never moved in the DOM when it is dragged, collapsed or hidden, it only gets a new position and size,
so an iframe keeps playing and an editor keeps its cursor. A hidden panel (collapsed, a tab in the back, another group
maximized) keeps its last size and is hidden with `visibility` and `inert`.

The arrangement is a tree (`DockTree`): splits (`row`/`col`) with weights, and tab groups at the leaves. At start the
layout is chosen in this order: the saved one (`persist`), else the `preset` (or the first of `presets`), else `layout`,
else the first panel with the others at their `place`. Every change goes through the pure functions of
`march/app-ui`, then the component measures its box (`computeRects`) and positions groups, strips and splitters.
`props.panels` may be a function: a panel added later goes to its `place`, a removed one leaves the tree.

Below `narrow` px (default 560) the workspace becomes one tab group without dragging; `narrowTabs="bottom"` puts the
tabs within thumb reach. On touch screens strips and gaps are larger. The short slide animation honors reduced motion.

## Props

- `panels` (required): `DockPanel[]` or a function. `DockPanel`: `id`, `title`, `content`, optional `icon`, `min:
  [w, h]` (px, default `[120, 80]`), `place`, `closable`, `badge`, `dirty` (dot on the tab), `disabled`, `onShow`.
  `place` is `{ near, zone, size, collapsed }`: where a panel unknown to the saved layout goes.
- `presets`: `{ name: { title, tree } }` with trees built by `row`, `col`, `tabs`. `preset` names the default one.
- `layout`: the default tree when there are no presets.
- `persist` and `storage`: save the layout under `<persist>:layout` and named layouts under `<persist>:saved`;
  `storage` is any `{ get, set }` (sync or async), default `localStorage`.
- `actions`: group buttons: `true` (default), `false` or a subset of `"menu" | "maximize" | "collapse"`.
- `narrow`, `narrowTabs`, `motion`, `icons`, `labels`, `label`, `id`, `class`: sizes, appearance, own texts, accessible name.
- `commands`: command id prefix (default `"dock"`); `false` registers none. Registered: Reset layout, Open all panels,
  one per preset.
- `api`, `onChange`, `onClose`: see below.

## Events

- `onChange(layout)` runs after every change with the new `DockTree` (not while narrow).
- `onClose(id)` runs when the close mark of a `closable` tab is used. Remove the panel from `panels` there; return
  `false` to keep it. Without handling it nothing is removed.
- `onShow` on a panel runs when it becomes visible.
- `api(a)` is called once with `DockApi`: `layout()` (reactive), `open`, `focus`, `collapse`, `close`,
  `toggleMaximize`, `focusMode`/`unfocus`, `preset`, `reset`, `expandAll`, `isOpen`, `load`, `layoutMenu()`.

## Example

```tsx
import { DockLayout, row, col, tabs, type DockApi } from "march/ui";

let $dirty = false;
let dock: DockApi | undefined;

const panels = [
  { id: "files", title: "Files", min: [160, 120], content: () => <FileTree /> },
  { id: "editor", title: "main.ts", dirty: () => $dirty, content: () => <Editor on:change={() => ($dirty = true)} /> },
  { id: "console", title: "Console", content: () => <Console /> },
];

export const Workbench = () => (
  <DockLayout
    panels={panels}
    presets={{
      main: { title: "Main", tree: () => row([0.25, tabs("files")], [0.75, col([0.7, tabs("editor")], [0.3, tabs("console")])]) },
    }}
    persist="workbench"
    api={(a) => (dock = a)}
    onChange={(tree) => console.log("layout changed", tree.root.t)}
  />
);

// Elsewhere: <Button on:click={() => dock?.open("console")}>Show console</Button>
```

## Accessibility and keyboard

The root is a `group` named "Workspace" (`label`). Each group holds a tab list; panels are `tabpanel`s named by their
tab. Splitters are separators with a value and a name. Strips are buttons that open their panel.
Arrows, Home and End move between tabs; Ctrl+Shift+Left/Right moves the tab within its group; Delete closes a closable
tab; Shift+F10 or the Menu key opens the panel menu (move, dock to an edge, join a group, collapse, fill, reset). On a
splitter the arrows resize (Shift: four steps), Enter or a double click equalizes. A dragged splitter snaps to another
splitter's line within 10 px. Every pointer action has a keyboard or menu path.

## Common mistakes

- Reading reactive state in `content` and expecting a rebuild: `content` runs once, so use signals inside it.
- Leaving `persist` off and expecting the layout to survive a reload.
- Not removing a closed panel from `panels` in `onClose`: the tab stays.
- Giving the root no height: the workspace fills its parent, so the parent needs a size.
- Forgetting that a panel `id` must appear in a preset's `tabs(...)`; unknown ids are dropped, missing ones go to `place`.
