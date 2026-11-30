`NODE_HEAD` is the height of a node's header strip (icon and title) on a `FlowCanvas`: 44 world units. Together with
`PORT_ROW` it lets the library know where every port is without measuring the DOM: the first port row starts exactly
`NODE_HEAD` below the node's top edge.

## When to use

Library code (`portPoint`, the canvas, the default node height) uses it. In app code it matters only for custom
geometry: a decoration placed under the header, a test that computes where a port is, or a node renderer that must
keep its header the same height so ports still line up. For port positions themselves call `portPoint`, which already
adds it.

The same number is exposed as `FLOW_NODE.head`.

## How it works

A port's centre is at `node.y + NODE_HEAD + index * PORT_ROW + PORT_ROW / 2`. The header height is fixed by this
constant and by the stylesheet, so changing only the constant would put edges off their ports. The default height of a
node before the canvas has measured it is `NODE_HEAD + 2 * PORT_ROW + 16`.

## Example

```ts
import { NODE_HEAD, PORT_ROW, createFlow } from "march/flow";

const flow = createFlow({ types });
const node = flow.node("hook")!;

// y of the second output port, written by hand (portPoint does the same sum).
const y = node.y() + NODE_HEAD + 1 * PORT_ROW + PORT_ROW / 2;
```

## Common mistakes

- Treating it as a theme setting: it is a geometry constant the CSS is written around.
- Forgetting that the value is in world units, not pixels on screen.
