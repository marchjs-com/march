`portsOf(type)` returns the input and output ports of a node type as `{ inputs, outputs }`, with empty lists when the
type declares none or does not exist. It saves you the `type?.inputs ?? []` dance every time you walk over ports.

## When to use

- Drawing or listing ports in your own node renderer or inspector.
- Writing a check such as "does this node type have an output called `yes`?".
- Working with the result of `flow.typeOf(node.type)`, which is `undefined` for an unknown type: `portsOf` accepts that
  `undefined` and still gives you two empty arrays.

The canvas uses the same ports when it draws a node.

## Parameters and return value

- `type`: a `FlowNodeType` or `undefined`.
- Returns `{ inputs, outputs }`, each a read-only list of `{ id, label? }`. A port's `id` is the second half of an edge
  end (`"node.id"`, see `endOf`); `label` is optional display text (string or function).

It does not copy the arrays; do not mutate them.

## Example

```ts
import { portsOf, createFlow } from "march/flow";

const flow = createFlow({ types, doc });
const node = flow.node("check")!;

const { inputs, outputs } = portsOf(flow.typeOf(node.type));
console.log(outputs.map((p) => p.id)); // ["yes", "no"]
```

## Common mistakes

- Reading `type.outputs.length` directly: `outputs` is optional on the type and the type itself can be missing.
- Assuming the order is alphabetical. It is the order of the type's declaration, and it decides the port's row.
