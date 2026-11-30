`hierarchy` turns nested data (a folder tree, a budget with categories and sub-categories) into a tree of nodes that has
everything a layout needs: a total value per node, its depth, its parent, and a unique key. Treemap and sunburst charts
build their layout from it, and you can use it for your own tree-based drawing.

## When to use

- Data shaped like `{ name, children: [...] }` with numbers on the leaves: `hierarchy`.
- Then lay it out: **squarify** (rectangles, treemap) or **partition** (angles, sunburst); walk it with **descendants**.
- Flat rows with no nesting: a normal chart or table.

## How it works

Pass one root row, or an array of top-level rows (they become the children of a synthetic empty root at depth 0). The
options tell it where to look in a row; each can be a property name or a function:

- `children` (default `row.children`) — the child rows. A row with no non-empty children array is a leaf.
- `value` (default `row.value`) — the leaf's number. Non-numbers count as 0 and negatives are clamped to 0.
- `label` (default `row.label`, else `row.name`, else `""`) — the text.
- `key` (default the path of labels from the root, `"World/Europe/France"`; with an array of top rows the path starts at the row, `"Europe/France"`; the index stands in for an empty label) — must be unique; you
  need it when two siblings share a label.

A node is `{ key, label, value, depth, datum, parent, children, branch }`. `value` of a parent is the sum of its children
(a number on a parent row is ignored). `datum` is your original row. `branch` is the index of the top-level branch the node
belongs to; charts use it to pick a colour so a whole branch has one hue.

## Parameters

- `data` — one row or an array of rows.
- `o` — `{ children, value, label, key }` as above.

## Returns

The root `HNode`.

## Example

```ts
import { hierarchy, descendants } from "march/charts";

const root = hierarchy({
  name: "Budget",
  children: [
    { name: "Product", children: [{ name: "Design", value: 30 }, { name: "Build", value: 70 }] },
    { name: "Sales", value: 50 },
  ],
});

console.log(root.value); // 150
console.log(descendants(root).map((n) => `${n.label}=${n.value}`));
// ["Product=100", "Design=30", "Build=70", "Sales=50"]
```

## Common mistakes

- Putting a number on a row that has children and expecting it to count: it is replaced by the sum of the children.
- Duplicate labels among siblings with default keys: the keys collide. Provide `key`.
