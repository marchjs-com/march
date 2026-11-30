`PORT_ROW` is the height of one port row on a node: 26 world units. Each input and output port gets one row below the
node header, so the position of port number `i` is known by arithmetic and edges can be drawn before (or without) any
DOM measurement.

## When to use

The canvas and `portPoint` use it. Use it yourself when you compute geometry on the flow's world coordinates: a
custom edge overlay, a test that checks where a port should be, or a node-height estimate (`NODE_HEAD + ports *
PORT_ROW`). For the point of a particular port, call `portPoint` instead of redoing the sum. The same number is
`FLOW_NODE.row`.

## How it works

For port index `i` on a node at `(x, y)`, the port's centre is `y + NODE_HEAD + i * PORT_ROW + PORT_ROW / 2`. Input
ports are listed on the node's inline-start side and output ports on the inline-end side, each in the order of the
node type's `inputs` / `outputs`; the longer of the two lists decides how many rows the port area has. The row height is
also baked into the stylesheet, so it is a constant, not an option.

## Example

```ts
import { NODE_HEAD, PORT_ROW } from "march/flow";

// Smallest height a node with 3 outputs needs before its fields (the canvas measures the real one).
const portsHeight = NODE_HEAD + 3 * PORT_ROW;
```

## Common mistakes

- Changing it expecting taller port rows: the CSS and the stored geometry would disagree and edges would miss their
  ports.
- Using it for fields: form fields inside a node have their own height; only ports use this row.
