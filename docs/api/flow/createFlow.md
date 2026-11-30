`createFlow({ types, doc?, undo? })` creates the **store** behind a node editor: the document (nodes, edges, groups,
viewport), the selection, the run state and every operation that edits them. `FlowCanvas` draws the store,
`FlowPalette` adds nodes to it, `FlowControls` runs it, and `flow.toJSON()` saves it. The store has no DOM; you can
build, edit and test a flow without any screen.

## When to use

Once per editor, before you render anything. Create the store, then hand it to `FlowCanvas`, `FlowPalette`,
`createFlowRunner` and your own panels, so all of them look at the same flow. For a read-only picture of a flow you
still use the same store (and `FlowCanvas`).

## Parameters

- `types`: the node types, an array of `FlowNodeType`: `type` (id), `label`, optional `description`, `icon`, `color`
  (theme token), `category` (palette section), `inputs` and `outputs` (`{ id, label? }` ports), `fields` (form controls
  inside the node: `kind` is `text`, `number`, `select` or `toggle`) and `run(ctx)`, the work the runner calls.
- `doc`: an optional starting `FlowDoc`. It is validated with `validateFlow`; an invalid document **throws** from
  `createFlow`.
- `undo`: record changes in the app's UndoManager (default `true`). Pass `false` for read-only or throwaway stores.

## Returns: the store

Signals (read by calling them, set with `.set`): `name`, `nodes` (a list of `NodeState`, each with signals `x`, `y`,
`label`, `data`, `h`), `edges`, `groups`, `viewport` (`{ x, y, zoom }`), `selection` (a set of node, edge and group ids)
and the run state `status`, `errors`, `counts` per node or edge. Methods:

- `addNode(type, x, y, data?)` returns the new id and selects it. Field defaults come from the type.
- `connect(from, to)` returns the edge id, or `null` when `canConnect` refuses: same node, an unknown port, a duplicate or a
  **cycle**. Ends are `"node.port"` strings.
- `remove(ids)` deletes nodes, edges or groups; a removed node takes its edges with it, a removed group keeps its nodes.
- `moveBy`, `group(ids, label?)`, `ungroup(ids)`, `copy(ids?)` / `paste(text, at?)` (JSON fragments, new ids).
- `toJSON()` and `load(doc, label?)`. `load` validates and throws on problems; with a `label` it is one undo step and
  keeps the current view, without it it is not undoable and also restores the saved viewport.
- `change(label, fn)` runs several edits as **one** undo step. Nested calls join the outer one.
- `typeOf(type)`, `node(id)`, `view` (set by the canvas: `fit`, `zoomBy`, `focusNode`, `layout`, `toWorld`, `center`),
  `pulse`, `onPulse`, `resetRun`.

## How it works

Each node's position and data are separate signals, so dragging redraws only that node and its edges. Every editing
method goes through `change`: it snapshots the document before and after, and if nodes, edges or groups differ it pushes
one entry to the UndoManager (loaded lazily on the first change). Undo restores the snapshot and reuses node states by
id so the DOM rows stay.

## Example

```tsx
import { createFlow, FlowCanvas, FlowPalette } from "march/flow";

const flow = createFlow({
  types: [
    { type: "webhook", label: "Order received", color: "brand-orange", category: "Triggers",
      outputs: [{ id: "out" }], run: () => ({ total: 120 }) },
    { type: "mail", label: "Send mail", category: "Actions", inputs: [{ id: "in" }],
      fields: [{ key: "to", label: "To", kind: "text", default: "" }] },
  ],
});

const a = flow.addNode("webhook", 0, 0);
const b = flow.addNode("mail", 320, 0);
flow.connect(`${a}.out`, `${b}.in`);

<div class="editor">
  <FlowPalette flow={flow} />
  <FlowCanvas flow={flow} />
</div>
```

## Common mistakes

- Rebuilding the store when data changes; keep one store and call `load`.
- Calling `signal.set` on nodes directly for user-visible edits: it skips undo. Use `moveBy`, `change` or the store methods.
- Giving `connect` a port that the type does not declare, or a connection that would create a cycle: you get `null`.
