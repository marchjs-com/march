`FLOW_SCHEMA` is the string `"march.flow/v1"`: the version tag every saved flow document carries in its `schema` field.
It is how a file says "I am a March flow, written in the first format", so that a loader can refuse anything else
instead of guessing.

## When to use

You rarely type the string yourself. `flow.toJSON()` writes it for you, and `flow.load(doc)` / `validateFlow(doc)`
check it. Import the constant when you build a document by hand or write a fragment yourself, so that a future version
bump changes one place:

- building a `FlowDoc` in code (tests, templates, a "new flow" button);
- recognising a flow in a mixed bag of files (a file picker, a paste handler);
- a TypeScript `FlowDoc` literal: its `schema` field has the literal type `typeof FLOW_SCHEMA`.

## How it works

It is a plain constant, not a signal. The format it names is a readable JSON document:

```json
{
  "schema": "march.flow/v1",
  "name": "Orders",
  "nodes": [{ "id": "hook", "type": "webhook", "x": 0, "y": 40, "data": { "path": "/orders" } }],
  "edges": [{ "id": "e1", "from": "hook.out", "to": "check.in" }],
  "groups": [{ "id": "g1", "label": "Payment", "nodes": ["pay", "mail"] }]
}
```

`validateFlow` reports a problem when `doc.schema !== FLOW_SCHEMA`, and `flow.load()` throws with that problem, so a
document with another or missing tag is never loaded. Copy and paste use the same tag: `flow.copy()` writes a small
document with this schema, and `flow.paste()` ignores text that does not validate.

## Example

```ts
import { FLOW_SCHEMA, createFlow, type FlowDoc } from "march/flow";
import { nodeTypes } from "./node-types";

// A starter document built by hand; the tag makes it loadable.
const starter: FlowDoc = {
  schema: FLOW_SCHEMA,
  name: "Empty flow",
  nodes: [{ id: "start", type: "webhook", x: 0, y: 0 }],
  edges: [],
};

const flow = createFlow({ types: nodeTypes, doc: starter });
```

## Common mistakes

- Hard-coding `"march.flow/v1"` in many places; a later version would then be missed in some of them.
- Expecting `load()` to migrate older documents. It only accepts this exact tag.
- Writing the tag but forgetting `nodes` and `edges` (both must be lists).
