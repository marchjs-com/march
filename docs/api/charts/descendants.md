`descendants` lists every node below a hierarchy node as a flat array, so you can loop over a whole tree (or a few levels
of it) with an ordinary `map` or `filter` instead of writing a recursive function.

## When to use

- Drawing or counting all nodes of a tree built with **hierarchy**: labels for every cell, "how many leaves".
- Only the direct children: use `node.children`.

## How it works

It walks the tree depth first, parents before their children (pre-order): a parent appears directly before its first
child. The `root` you pass is not included. `maxDepth` limits how many levels below `root` are returned: `1` gives only
the direct children, `2` children and grandchildren; the default is unlimited. Nodes below the limit are skipped (their own
descendants too). The result is a new array each call; the nodes are the same objects as in the tree.

## Parameters

- `root` — a node (usually the root returned by `hierarchy`, but any node works to get a subtree).
- `maxDepth` — levels below `root` to include (default `Infinity`).

## Returns

`HNode[]`.

## Example

```ts
import { hierarchy, descendants } from "march/charts";

const root = hierarchy([
  { name: "Apps", children: [{ name: "Web", value: 4 }, { name: "Mobile", value: 6 }] },
  { name: "Docs", value: 2 },
]);

const leaves = descendants(root).filter((n) => n.children.length === 0);
console.log(leaves.map((n) => n.label)); // ["Web", "Mobile", "Docs"]

const firstLevel = descendants(root, 1); // Apps and Docs only
```

## Common mistakes

- Expecting the root in the result.
- Counting leaves by `depth`: leaves can be at different depths; check `children.length === 0`.
- Mutating the returned array and expecting the tree to change: it is a copy of references.
