`disposeUndo()` stops the undo manager and throws away its history. The listener that records commands returning
`{ undo, redo }` is removed, and the next call to `undoStack()` starts with an empty stack.

## When to use

- In tests, to start every case with an empty history.
- When a document or workspace is closed and its undo steps must not apply to the next one.
- To change `limit`, `mergeMs` or `commands`, use `configureUndo(...)`; it disposes for you, and so it also clears the
  history.

## How it works

`undoStack()` returns the app's single undo history (a lazily created singleton, see `defineManager`). The history lives
in the instance, not in storage. Disposing removes the `onCommandRun` subscription that turns a command's returned
`{ undo, redo }` into a step, forgets the instance (so `past()`, `future()`, `canUndo()` and the saved marker are gone),
and emits `undo:dispose` on the `managers` channel.

The commands registered by `undoCommands()` (`edit.undo`, `edit.redo`) are not removed. They read the stack through
`undoStack()`, so after a dispose they work on the new, empty history, and `canUndo()` is `false` until something is
recorded again.

## Returns

`void`.

## Example

```ts
import { undoStack, undoCommands, disposeUndo } from "march/managers";

undoCommands(); // mod+z / mod+shift+z
let name = "A";
undoStack().push({ label: "Rename", undo: () => (name = "A"), redo: () => (name = "B") });

export function closeDocument(): void {
  disposeUndo(); // the next document starts with nothing to undo
}
```

## Common mistakes

- Calling it to "mark a save point". Use `undoStack().markSaved()`; dispose forgets everything.
- Holding `const u = undoStack()` across a dispose. The old object keeps its entries but is no longer the app's stack.
