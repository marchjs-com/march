`emit({ port: value })` is what a node's `run()` returns when it wants to send values on **some** of its outputs and
leave the others silent. It is how a flow branches: a condition node sends the order out of `yes` or out of `no`, and
only the chosen branch runs afterwards.

## When to use

- A plain `return value` from `run()` sends that value on **every** output port. That is right for one-output nodes.
- Use `emit({ ... })` for nodes with several outputs where the result decides the route: conditions, routers, "split
  valid / invalid", error outputs.

## How it works

`emit` wraps the object in a hidden marker (a Symbol key) so the runner can tell "I chose outputs" from "this is just my
value, even if it is an object". The runner (`createFlowRunner`) reads it with `emitted(result)`:

- ports named in the object receive their value and the edges leaving them fire (dots travel, counters count);
- output ports **not** named are skipped, and so are the nodes that depend only on them (their status becomes
  `skipped`);
- a node with several inputs still runs if at least one input arrived with a value (a merge node after a branch).

Throwing from `run()` instead fails the node (status `error`) and skips what follows.

## Parameters and return value

- `ports`: an object whose keys are output port ids of the node type and whose values are what to send.
- Returns an opaque object to return from `run()`. Do not read its fields; use `emitted` if you must look inside.

## Example

```ts
import { emit, type FlowNodeType } from "march/flow";

const condition: FlowNodeType = {
  type: "condition",
  label: "Amount check",
  inputs: [{ id: "in" }],
  outputs: [{ id: "yes" }, { id: "no" }],
  fields: [{ key: "limit", label: "Limit", kind: "number", default: 400 }],
  run: ({ input, data }) =>
    (input as { total: number }).total >= Number(data.limit)
      ? emit({ yes: input })   // only the "yes" edge fires
      : emit({ no: input }),   // only the "no" edge fires
};
```

## Common mistakes

- Returning a plain object like `{ yes: order }` and expecting a choice: without `emit` the object is the value, sent on
  every output.
- Naming a port that the node type does not declare; nothing is connected to it, so the value goes nowhere.
