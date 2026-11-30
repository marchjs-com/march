`threadPath` finds where an item sits in a ThreadNav tree. Given the tree and an id, it returns the chain of items from
the top-level section down to the item: `[section]`, `[section, category]` or `[section, category, page]`. ThreadNav
uses it to know which bead, category and page to mark for `value`, and passes the same kind of path as the second
argument of `onNavigate`. It is exported so your own code can answer the same question: build a page title
("Forms · Components"), show breadcrumbs, or pick the section's colour for a header.

## Parameters

- `items` — the tree, as given to ThreadNav: `ThreadNavItem[]`, where each item may have `children`. Any depth is
  searched, although ThreadNav itself draws three levels.
- `id` — the id to look for. `null`, `undefined` and `""` return an empty path at once.

## Returns

A new array `ThreadNavItem[]`, from the outermost item to the one with that id (the same objects as in the tree, not
copies). It is empty when the id is not found. The search is depth-first in the order of `items`, and the first item
with that id wins, so ids should be unique across the whole tree.

## Example

```ts
import { threadPath, type ThreadNavItem } from "march/ui";

const tree: ThreadNavItem[] = [
  { id: "ui", label: "Components", color: "brand-blue", children: [
    { id: "ui/forms", label: "Forms", children: [{ id: "ui/forms/input", label: "Input", href: "/ui/forms/input" }] },
  ] },
];

const trail = threadPath(tree, "ui/forms/input");
// ["Input", "Forms", "Components"] → "Input · Forms · Components"
document.title = trail.map((x) => x.label).reverse().join(" · ");
const accent = trail[0]?.color;   // the section's colour token
```

## Common mistakes

- Reading `path[path.length - 1]` without checking the length: an unknown id gives `[]`.
- Calling it in a hot loop on a big tree: it walks the tree each time. Compute it once in a `computed` keyed on the id.
- Expecting it to match by `href`: it matches `id` only.
