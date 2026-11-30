`FLOW_NODE` bundles the three node geometry numbers in one object: `{ width: 232, head: 44, row: 26 }`, in world units.
They are the same values as `NODE_W`, `NODE_HEAD` and `PORT_ROW`, grouped for code that lays out nodes by hand.

## When to use

- A custom layout or a "place the next node" helper that needs the node's width (`width`) and where ports sit.
- A test or an exporter that must reproduce the canvas's geometry: header height (`head`) and one port row (`row`).
- An overlay that follows a node's port.

Prefer the named constants when you need only one number. For the position of a particular port use `portPoint`, which
already applies all three.

## How it works

It is a plain object with fixed values; it is not reactive and cannot be changed to restyle nodes (the stylesheet is
written around the same numbers). Port `i`'s centre is `y + head + i * row + row / 2`; an output port is at `x + width`.
A node's height is not here because it depends on its ports and fields: read it from `node.h()`.

## Example

```ts
import { FLOW_NODE } from "march/flow";

// Height of the port area of a node type with three outputs.
const portArea = (outputs: number) => FLOW_NODE.head + outputs * FLOW_NODE.row;

// A node's output edge x position.
const rightEdge = (x: number) => x + FLOW_NODE.width;
```

## Common mistakes

- Mutating it. It is shared by the whole app and the canvas does not read your copy.
- Looking for a `height` key: node height varies, so use `NodeState.h`.
