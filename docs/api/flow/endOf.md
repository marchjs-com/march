`endOf(ref)` splits an edge end such as `"check.in"` into its node id and port id: `["check", "in"]`. Edges in a flow
document name their ends as `"node.port"` strings, and this is the one place that knows how to take them apart.

## When to use

Whenever you read `flow.edges()` or a saved document and need to know which node an edge touches: finding the
neighbours of a node, drawing your own edge list, checking a connection in a test, or writing a node runner. The canvas,
the runner, `validateFlow` and `portPoint` all use it.

## Parameters and return value

- `ref`: a string `"nodeId.portId"`.
- Returns a tuple `[nodeId, portId]`. The port is everything after the **last** dot, so node ids cannot contain dots
  (`validateFlow` rejects them). A string without a dot returns `[ref, ""]`: the whole text is the node and the port is
  empty.

It does not check that the node or the port exists.

## Example

```ts
import { endOf, createFlow } from "march/flow";

const flow = createFlow({ types, doc });

// Ids of the nodes that feed "check".
const feeders = flow.edges()
  .filter((e) => endOf(e.to)[0] === "check")
  .map((e) => endOf(e.from)[0]);

const [node, port] = endOf("hook.out"); // "hook", "out"
```

## Common mistakes

- Splitting with `ref.split(".")`: it breaks as soon as a port id contains a dot. `endOf` splits at the last one.
- Building a ref with a dotted node id; the document would fail validation.
