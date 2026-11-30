`TreeView` is a tree for large hierarchies: a file explorer, an organisation chart, a category browser, a project outline.
Only the rows in view are in the DOM, so thousands of open nodes stay smooth. Folders can fetch their children the first
time they open, people can select one or many nodes, drag nodes to reorder or move them (before, after or inside another
node), and a search box can filter the tree while keeping the path to every hit open and highlighting the matching text.
It follows the full tree keyboard model, so it works without a mouse.

## When to use

- A big or dynamic tree: lazy folders, selection, drag and drop, search: **TreeView**.
- A short, static tree (a few dozen nodes, a sidebar outline): the lighter **Tree**.
- Rows and columns of data that can be grouped: **DataGrid**.
- Parts of a whole, drawn by size: **Treemap** or **SunburstChart**.

## How it works

`TreeView` runs once and keeps its own copy of the nodes. When you pass `nodes` as a signal or getter (`nodes={$files}`),
the copy follows it, which is also how you own the data. When the user moves nodes, the tree changes its copy first (it
already shows the move) and then calls `onMove`. A virtual window draws only the visible rows, `rowHeight` px each
(default 32), inside a scroll area of `height` px (default 360), or of the height of its box with `height="fill"`
(use it in a panel that has a fixed size).

- **Nodes.** `{ id, label, icon?, meta?, children?, lazy?, disabled?, data? }`. `id` must be unique in the whole tree.
  `meta` is trailing text such as a size or a count. `children` makes a folder; with none and no `lazy` the node is a
  leaf. Nodes without their own `icon` get a folder or file icon (turn that off with `icons={false}`).
- **Lazy children.** A node with `lazy: true` has no children yet. The first time it opens, `load(node)` is called; it
  returns a promise of the children, which are then kept. While it waits the row shows a spinner; if the promise rejects,
  the row shows a "Retry" button (text in `labels.retry`).
- **Opening.** `expanded` lists the ids open at the start (a lazy folder among them loads at once). `onExpand(id, open)`
  reports each change. The arrow can be replaced with `chevron={(node, open) => …}` or removed with `chevron={false}` (a
  double click and the keyboard still open rows).
- **Selection.** `selection` is `"single"` (default), `"multiple"` or `"none"`, and may be a signal: narrowing it trims the
  selection at once. `selected` gives the ids selected at the start; `onSelect(ids, nodes)` runs on every change. Enter or
  double-click on a leaf calls `onActivate(node)`.
- **Search.** `search` is a text (a signal is typical): only matching nodes and their ancestors are shown, the ancestors
  open, and matching text is highlighted. Only nodes that are already loaded are searched. With no match the tree shows
  `labels.noMatch(query)`.
- **Drag and drop.** With `draggable` (default `false`) rows can be dragged; the ghost shows the first label and a count
  (`ghost(nodes)` replaces it). The target can be dropped before, after or inside another node; the tree scrolls near its
  edges and opens a folder you hover over. `canDrop(ids, target, position)` can refuse a drop (a node never drops into
  itself). `onMove(ids, targetId, position)` is called after the move. From the keyboard, Alt+↑ and Alt+↓ move a node among
  its siblings.
- **Controlling it from outside.** `api` is called once with `{ reveal(id), expand(ids), collapseAll(), expanded(),
  select(ids), focus() }`; `reveal` opens the folders above a node, moves the cursor to it and scrolls it into view
  (an editor's "show in explorer").
- **Texts and look.** `labels` is `{ loading(label), retry, empty, noMatch(query) }`, `empty` is `true`, `false` or your
  own node, `animate={false}` turns off the open, landing and ghost animations, and `m:color` colours the whole tree.

## Props

- `nodes` — array, signal or getter of nodes. **Required.**
- `load` — loads the children of `lazy` nodes.
- `selection`, `selected`, `onSelect`, `onActivate` — selection and activation.
- `expanded`, `onExpand`, `chevron`, `icons` — opening and look of rows.
- `search` — text to filter by.
- `draggable`, `canDrop`, `onMove`, `ghost` — drag and drop.
- `height` (px or `"fill"`, default 360), `rowHeight` (default 32), `api`, `empty`, `labels`, `animate`, `label`
  (accessible name, default "Tree"), `class`.

## Example

```tsx
import { TreeView, type TreeViewNode } from "march/components/data/tree-view";

function Explorer(props: { roots: TreeViewNode[]; listDir: (id: string) => Promise<TreeViewNode[]>; open: (id: string) => void }) {
  let $query = "";
  let $selected: string[] = [];
  return <section class="explorer">
    <input type="search" placeholder="Search files" bind:value={$query} />
    {/* folders marked lazy fetch their children the first time they open */}
    <TreeView nodes={props.roots} selection="multiple" search={$query} draggable height={400}
      load={(node) => props.listDir(node.id)}
      onSelect={(ids) => { $selected = ids; }}
      onActivate={(node) => props.open(node.id)}
      onMove={(ids, target, position) => console.log(`moved ${ids.length} node(s) ${position} ${target}`)} />
    <p>{$selected.length} selected</p>
  </section>;
}
```

## Accessibility and keyboard

The tree is `role="tree"` (with `aria-multiselectable` when it allows many) and rows are `treeitem`s with `aria-level`,
`aria-setsize`, `aria-posinset`, `aria-expanded`, `aria-selected` and `aria-busy` while loading. The tree is one tab
stop; the cursor row is announced through `aria-activedescendant`. Keys: ↑ ↓ Home End PageUp PageDown move; → opens a
folder or goes to its first child; ← closes it or goes to the parent (mirrored in right-to-left languages); Enter selects
and opens a folder or activates a leaf; Space selects (toggles in multiple mode); Shift+arrows extend the selection;
Ctrl+A selects all; `*` opens the siblings; typing jumps to a matching label; Alt+↑ and Alt+↓ move a node. Motion follows
the motion engine, so reduced motion applies.

## Common mistakes

- Giving duplicate `id`s: ids identify nodes for selection, opening and moves; they must be unique across the whole tree.
- Marking a node `lazy` without `load`: it cannot fetch anything and stays empty.
- Expecting search to find unloaded nodes: only loaded nodes are searched; load or `expand` the folders first.
- Mutating the nodes array: replace it (`$files = [...]`) so the tree notices.
- Dropping rows into a lazy folder that has not loaded: the move waits for the fetch; make `canDrop` refuse it if that is
  not what you want.
- Using it for ten static items: that is `Tree`; the virtual window adds a fixed height and some weight for nothing.
