`addControls(api, region, nodes, base = 10)` puts one node or a list of nodes into a region of a layout, giving them
increasing `order` values: the first gets `base`, the next `base + 1`, and so on. It is the helper `Layout` uses for
its `corners` prop (base 10) and `Page` for its own `corners` (base 20, so a page's controls sit after the layout's in
the same corner). It is exported for components that build on Layout. In app code pass `corners` to Layout or Page,
or call `useLayout().add(region, node, order)` for a single node.

## How it works

`nodes` is turned into a list: an array stays as it is, a single value becomes a one-item list, and `null`,
`undefined` or `false` give an empty list (so `cond && <X/>` works). Each item that is a DOM `Node` is passed to
`api.add(region, node, base + i)`; anything else (a string, a number, a function) is skipped without a warning. In a
corner, a lower `order` means nearer the corner's edge; in a slot (`header`, `aside`, …) the nodes are appended and
the order is ignored. Each node is removed when the calling component is disposed. `addControls` returns nothing, so
the owner's cleanup is the only way to take them out.

## Parameters

- `api` — the `LayoutApi` (from `useLayout()`).
- `region` — a corner (`"top-start"`, `"top-end"`, `"bottom-start"`, `"bottom-end"`) or a slot name.
- `nodes` — a node, a list of nodes, or nothing.
- `base` — the order of the first node. Default `10`.

## Example

```tsx
import { addControls, useLayout, Button, Badge } from "march/ui";

// An editor component that places its status and action into the page's top-end corner.
function EditorChrome(props: { save: () => void }) {
  const layout = useLayout();
  // order 30, 31: after the layout's (10…) and the page's (20…) controls in that corner
  if (layout) addControls(layout, "top-end", [
    <Badge tone="info">Draft</Badge>,
    <Button size="sm" on:click={props.save}>Save</Button>,
  ], 30);
  return null;
}
```

## Common mistakes

- Passing text: `addControls(api, "top-end", "Draft")` adds nothing; wrap it in an element.
- Calling it outside a component: there is no owner to remove the nodes later, so they stay until the page reloads.
