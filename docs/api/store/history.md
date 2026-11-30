`history(node, options?)` gives a store node undo and redo. It remembers the state of the node after every change and lets
you step back and forward through those states, which is what a form editor, a drawing tool or a settings page needs.

## When to use

- Undo/redo for a document-like piece of state (an editor's content, a form being filled, a board layout): **history**
  on that node.
- Saving state across page loads: `persist`.
- A frozen copy of the state to keep or compare: `snapshot`.
- An audit trail of what changed, for debugging: `storeLog`.

## How it works

`history(node)` takes a first copy of the node (`structuredClone`) as the starting state, then subscribes to every change at
or below the node. Each change event stores a new copy as the current state and clears the redo stack. A group of writes
inside `batch(() => { … })` makes **one** event, so it is one undo step. Pass the part of the store you want to track
(`app.form`), not the whole store, unless you want everything undoable.

- `undo()` moves one state back and applies it to the node; `redo()` moves forward again. The node is rewritten in a
  batch: keys missing from the saved state are deleted, the saved keys are set (arrays are replaced in place).
  Applying a state does not create a new history step.
- `canUndo()` and `canRedo()` are reactive: read them in JSX to enable or disable buttons.
- `clear()` forgets the past and the future and makes the current state the new starting point.
- `dispose()` stops listening. Call it when the node's owner goes away.
- `limit` (default `100`) is the number of undo steps kept; older ones are dropped.

Because every step is a full copy, the node must be cloneable data (plain objects, arrays, dates, numbers, strings): not
functions or class instances. Keep large binary data out of tracked nodes.

## Parameters and returns

- `node`: a store, or a nested object or array of one.
- `options.limit`: maximum undo steps (default 100).
- Returns `History`: `undo()`, `redo()`, `canUndo()`, `canRedo()`, `clear()`, `dispose()`.

## Example

```tsx
import { store, history } from "march/store";
import { Button } from "march/ui";

const app = store({ form: { title: "", tags: [] as string[] } });
const h = history(app.form, { limit: 50 });

function Editor() {
  return (
    <section>
      <input value={app.form.title} on:input={(e) => { app.form.title = e.currentTarget.value; }} />
      <Button on:click={() => app.form.tags.push("new")}>Add tag</Button>
      <Button disabled={!h.canUndo()} on:click={() => h.undo()}>Undo</Button>
      <Button disabled={!h.canRedo()} on:click={() => h.redo()}>Redo</Button>
    </section>
  );
}
```

## Common mistakes

- Tracking the whole app store: every unrelated change becomes an undo step. Track the node that matters.
- Typing in a field and expecting one step per word: every write is a step; write on `change`, or group writes with
  `batch`.
- Forgetting `dispose()` for a history created in a component that goes away.
