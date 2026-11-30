`configureUndo` sets the size and behaviour of the app's undo / redo history. The undo manager (`undoStack()`) keeps one
history for the whole app: you record a change with `push()` (already made) or `run()` (do it now and record it), and
`undo()` / `redo()` walk back and forward. It is built on the command registry, so a command can create steps and the
`edit.undo` / `edit.redo` commands (`mod+z`, `mod+shift+z`) can be shown in menus and the command palette.

## When to use

- The default of 100 remembered steps is too few or too many for your editor: `limit`.
- Typing produces one step per key and you want to group it differently: `mergeMs`.
- You do not want commands whose `run()` returns `{ undo }` to be recorded automatically: `commands: false`.
- Calling `push()`, `undo()` or `redo()` with the defaults needs no configuration.

## How it works

`configureUndo(config)` merges the options and disposes the live manager (the command listener is removed); the next
`undoStack()` call starts a new, empty history. Entries pushed with the same `merge` key within `mergeMs` of each other
become one step, so typing "hello" is one undo, not five. Past steps beyond `limit` drop off from the oldest end. Pushing
a new step after undoing clears the redo list. Recording starts with the first `undoStack()` or `undoCommands()` call.

## Parameters

- `config.limit` — number of steps kept; the oldest is dropped when it is exceeded. Default `100`.
- `config.mergeMs` — entries with the same `merge` key within this many ms are one step. Default `1000`.
- `config.commands` — `true` (default): a command whose `run()` returns an object with `undo` (and optionally `redo`,
  `label`, `merge`) is recorded as a step; the command's title is the label.

## Returns

Nothing (`void`).

## Example

```ts
import { configureUndo, undoStack, undoCommands } from "march/managers";

configureUndo({ limit: 200, mergeMs: 800 });
undoCommands(); // registers edit.undo (mod+z) and edit.redo (mod+shift+z)

const rename = (row, next) => {
  const old = row.name();
  undoStack().run("Rename row", () => row.setName(next), () => row.setName(old));
};
```

## Common mistakes

- Configuring after changes were recorded: the history is thrown away.
- Pushing an entry whose `undo` does not reverse the effect exactly: later steps then act on a wrong state.
