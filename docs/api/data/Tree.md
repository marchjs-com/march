`Tree` shows a small hierarchy as nested rows that open and close: the folders of a project, the sections of a
settings page, the chapters of a manual. Each node has a label and may have an icon, a trailing meta text (a size, a
count) and children. Clicking a branch opens or closes it and selects it; the keyboard works the way people expect
from a file explorer (arrows move, → opens, ← closes). Long labels scroll into view instead of ending in "…".

## When to use

- A few dozen to a few hundred nodes, all known up front: **Tree**.
- Thousands of nodes, children loaded lazily, drag and drop, or rename in place: **TreeView** (virtualized, same row
  look and keys).
- Editing the structure itself (add, move, delete nodes): **TreeEditor**.
- One level of links: a list of **ListRow**s or a **NavMenu**.

## How it works

`Tree` builds a nested `<ul role="tree">` from `nodes`. Every node becomes an `<li role="treeitem">`
holding its row (a `ListRow` with a Chevron and the icon in the lead, the label, and the meta in the trail) and, for a
branch, a `<ul role="group">` with its children.

- **`nodes` is live.** When it changes (assign a new array to the signal you pass), the rows are drawn again. Open
  branches stay open, because open state is kept by node `id`, and the Tab stop is kept too (see Focus). Mutating the
  array in place is not seen; assign a new one.
- **Open state** lives inside the component, starting from `expanded`. Opening and closing only toggles the `hidden`
  attribute of the child group and turns the Chevron; nothing is rebuilt.
- **Selection** is yours: `selected` (a value or accessor) marks the row whose `id` matches as active
  (`aria-selected="true"`), and `onSelect(node)` tells you what the user chose. The tree does not change `selected`
  by itself.
- **Clicking**: with `toggle="row"` (default) a click on a branch row toggles it and calls `onSelect`. With
  `toggle="chevron"` only the arrow opens / closes, and a click elsewhere on the row only selects.
- **Focus** is on the `treeitem` itself, with roving tabindex: exactly one item is in the Tab order (the first one at
  start, then the last one focused). A redraw caused by new `nodes` does not lose it.

## Props

- `nodes` — the tree: `{ id, label, icon?, meta?, children? }[]`. `id` must be unique in the whole tree. `label` is
  text or a node; `icon` an icon from `march/icons` or a node; `meta` trailing text; a node with a non-empty
  `children` array is a branch.
- `selected` — id of the selected node, or an accessor / signal of it.
- `onSelect(node)` — called with the node the user activates (click, Enter or Space).
- `expanded` — ids of the branches open at start. Default none. Read once.
- `label` — accessible name of the tree; may be a signal or function and updates live. Default "Tree" (translated). Give it a real name ("Project files").
- `chevron` — `true` (default) the turning Chevron, `false` no arrow, or `(node, open) => node` your own mark;
  `open()` is a live accessor, and your mark does not rotate by itself.
- `toggle` — `"row"` (default) or `"chevron"`: what opens and closes a branch on click.
- `class` — extra classes on the tree.

The active-row tint follows the accent; set another with `m:color`.

## Events

`onSelect(node)` is called on click, Enter and Space. On a branch with `toggle="row"`, the same click or key also
opens or closes it.

## Example

```tsx
import { Tree, type TreeNode } from "march/data";
import { folder, fileText } from "march/icons";

const files: TreeNode[] = [
  { id: "src", label: "src", icon: folder, children: [
    { id: "src/app.tsx", label: "app.tsx", icon: fileText, meta: "4 KB" },
    { id: "src/routes", label: "routes", icon: folder, children: [
      { id: "src/routes/home.tsx", label: "home.tsx", icon: fileText, meta: "2 KB" },
    ] },
  ] },
  { id: "package.json", label: "package.json", icon: fileText, meta: "1 KB" },
];

function Explorer(props: { open: (path: string) => void }) {
  let $file: string | null = "src/app.tsx";
  return <Tree
    label="Project files"
    nodes={files}
    expanded={["src"]}
    selected={$file}
    // only files open an editor; folders just expand
    onSelect={(node) => { if (!node.children) { $file = node.id; props.open(node.id); } }}
    toggle="chevron"
  />;
}
```

## Accessibility and keyboard

`role="tree"` with `treeitem`s, nested `group`s, `aria-level`, `aria-expanded` on branches and `aria-selected` on every
item. Keys on a focused item: ↑ ↓ move among the visible items, Home / End jump to the first / last; → opens a closed
branch, then moves into its first child; ← closes an open branch, then moves to its parent (→ and ← swap in
right-to-left text); Enter or Space activates (selects, and toggles a branch with `toggle="row"`). Tab leaves the tree
and returns to the last focused item. The Chevron turns with the motion duration tokens; the indent uses logical
properties.

## Common mistakes

- Pushing into the `nodes` array and expecting an update: assign a new array. Thousands of nodes or lazy children still
  belong to TreeView.
- Expecting the selection to move by itself: update your `selected` signal in `onSelect`.
- Re-using an id in two branches: open state and selection are keyed by `id`.
- Setting `expanded` later to open a branch: it is only the starting state.
- Writing `selected={$file.peek()}`: that is read once; pass `$file` so the active row follows it.
