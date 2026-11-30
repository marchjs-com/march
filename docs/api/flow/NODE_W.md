`NODE_W` is the width of every node on a `FlowCanvas`: 232 world units. A node's width is fixed, not measured, so the
canvas, the minimap and the layout can place things without asking the DOM.

## When to use

App code almost never needs it: `FlowCanvas` and `Minimap` already use it. Read it when you do your own geometry on
the flow's world coordinates:

- a custom overlay or toolbar that sits next to a node (`node.x() + NODE_W`);
- a hand-made layout or a "place next to the selected node" command;
- tests that compute where an output port is. For ports, prefer `portPoint`.

The same number is also available as `FLOW_NODE.width`.

## How it works

World units are the flow's own coordinates (the `x` and `y` in the saved JSON); the canvas scales them by the zoom
(0.25 to 2.5). `x` is logical: it grows toward the inline end, so in a right-to-left page the drawing mirrors, and a
node's output ports sit at `x + NODE_W` and its input ports at `x`. Heights vary with the number of ports and fields,
so they are measured and kept per node in `NodeState.h`; width is the one constant.

## Example

```ts
import { NODE_W, createFlow } from "march/flow";

const flow = createFlow({ types });
const first = flow.nodes()[0]!;

// Add the next node to the right of the first, one gap (96 units) away.
flow.addNode("mail", first.x() + NODE_W + 96, first.y());
```

## Common mistakes

- Using it as a screen size in pixels. It is in world units; multiply by `flow.viewport().zoom` for pixels.
- Hard-coding 232 in your own code instead of importing the constant.
