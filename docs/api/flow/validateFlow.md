`validateFlow(doc, types?)` checks an untrusted flow document and returns a list of readable problems; an empty list
means the document is valid. Use it before you load JSON that came from a file, the network, a paste or an AI.

## When to use

- An "Import" button: show the problems to the user instead of crashing.
- A JSON editor beside the canvas: show the list as live diagnostics.
- A test or a build step that checks the flow files you ship.

`flow.load(doc)` calls it for you and throws `Error` with the problems joined by newlines, so call `validateFlow` yourself
only when you want to show or handle them differently.

## Parameters and return value

- `doc`: anything (`unknown`). It does not have to be an object; non-objects give one problem.
- `types`: the node types (`flow.types`). Optional, but without it the checks that need types are skipped.
- Returns `string[]`: sentences in the current language (they go through `t`), such as `Node "check" has an unknown
  type "iff".` or `Edge "e1": "from" must name an output as "node.port".`.

## What is checked

- the document is an object whose `schema` is `FLOW_SCHEMA`, with `nodes` and `edges` lists (a missing `nodes` list
  returns at once);
- every node has a non-empty string `id` with no dots, unique ids, numeric `x` and `y`;
- with `types`: every node's `type` exists, and every edge's `from` names an existing node's **output** and `to` an
  existing node's **input**; without `types` the edge ends only have to name an existing node;
- every group names only existing nodes;
- the edges form no loop: the nodes of a loop wait for each other and would never run, so a loop is reported as a problem.

It does **not** check for duplicate edge ids or duplicate edges; a loaded document is trusted on those. `flow.connect`
refuses to draw a loop, so only a hand-written or generated document can have one.

## Example

```ts
import { validateFlow } from "march/flow";

function importText(text: string) {
  let doc: unknown;
  try { doc = JSON.parse(text); } catch { return alert("Not JSON"); }
  const problems = validateFlow(doc, flow.types);
  if (problems.length) return showErrors(problems);
  flow.load(doc as never, "Import"); // one undo step
}
```

## Common mistakes

- Passing a JSON **string**: parse it first.
- Leaving out `types` and assuming the node types were verified.
