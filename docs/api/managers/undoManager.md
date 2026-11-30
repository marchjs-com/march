`undoManager` is the handle on the undo manager itself: the lazily created singleton behind `undoStack()`,
`configureUndo()` and `disposeUndo()`. It gives you the lifecycle and options, not the history.

## When to use

- Changing options: `undoManager.configure({ limit: 500, mergeMs: 600 })`.
- Asking whether recording has started: `alive()` is `false` until the first `undoStack()` or `undoCommands()` call.
- Code that should follow a restart: `get()` tracks a version signal.
- To record or undo steps, use `undoStack()`.

## How it works

The manager has a config (defaults `limit: 100`, `mergeMs: 1000`, `commands: true`) and at most one live stack. On
first `get()` it builds the stack and, when `commands` is true, subscribes to command runs: a command whose result has an
`undo` function becomes a step (labelled with the result's `label` or the command's title). The built-in `edit.undo`
and `edit.redo` commands are skipped so undo cannot record itself. `configure(partial)` merges options and disposes the
live stack, **which also drops the recorded history**; the next `get()` starts empty. `dispose()` removes the command
subscription and forgets the stack. Events: `undo:start`, `undo:dispose`.

## Returns

`{ name: "undo", get(), alive(), configure(partial), config(), dispose() }`.

## Example

```ts
import { undoManager, undoStack } from "march/managers";

// Do this at startup, before anything is recorded
undoManager.configure({ limit: 250, mergeMs: 700 });

// Stop turning command results into steps; push manually instead
undoManager.configure({ commands: false });

console.log(undoManager.alive());        // false until undoStack() is called
undoStack().push({ label: "Move", undo: () => {}, redo: () => {} });
console.log(undoManager.alive());        // true
```

## Common mistakes

- Calling `configure()` while the user has history: it is lost. Configure at startup.
- Expecting `commands: false` to remove `edit.undo` / `edit.redo`: it only stops commands from being auto-recorded.
