`undoStack()` returns the app's undo and redo history. You record what the user did together with how to take it back, and
the stack gives you `undo()`, `redo()` and reactive labels for the buttons ("Undo: Rename"). It is created on first call
and is shared by the whole app, so a toolbar, a menu and a keyboard shortcut all drive the same history.

## When to use

- Any editing UI: rename, delete a row, move a card, paste.
- For an editor with its own private history (a text editor inside a dialog), take a separate stack with `undoHistory()`
  so its steps do not mix with the app's.
- To get the toolbar, menu and Ctrl/Cmd+Z wiring for free, also call `undoCommands()`.

## How it works

The stack holds two lists, `past` and `future`, of steps `{ label, undo, redo?, merge? }`. Recording a new step empties
`future`. `undo()` moves the newest step to `future` and awaits its `undo` function; `redo()` does the reverse; both resolve
`true`, or `false` when there is nothing to do. While a step replays, `push` calls are ignored, so an undo that sets state
cannot record itself. The oldest steps drop out above `limit` (default 100).

Ways to record:

- `push({ label, undo, redo })`: you already made the change; record how to revert and repeat it.
- `run(label, apply, revert, merge?)`: runs `apply()` now, records it (`apply` is the redo), and returns its result.
- `transaction(label, fn)`: every push inside `fn` becomes one step; undo runs them in reverse, redo in order. Nested
  transactions join the outer one.
- Commands: with `commands: true` (the default), a registered command whose `run()` returns `{ undo, redo? }` is recorded
  automatically, labelled with its title.
- Merging: entries with the same `merge` key pushed within `mergeMs` (default 1000) of each other become one step that
  keeps the first `undo` and takes the last `redo` and label, which is what you want for typing. A step at the saved point
  is never merged into.

Reading: `canUndo()`, `canRedo()`, `past()` (labels, newest first), `future()` (labels, next first). `markSaved()` remembers
the current point and `atSaved()` is `true` when the history is back at it; use it for a "dirty" indicator. `clear()` empties
everything. Events: `undo:push`, `undo`, `redo`, `saved`, `clear` on the `managers` channel.

## Example

```tsx
import { undoStack, undoCommands } from "march/managers";
import { Button } from "march/ui";

let $rows = ["Alpha", "Beta"];

function Rows() {
  const u = undoStack();
  undoCommands(); // registers mod+z / mod+shift+z for menus and the palette

  const remove = (i: number): void => {
    const row = $rows[i];
    u.run(`Delete ${row}`, () => { $rows = $rows.filter((_, j) => j !== i); }, () => { $rows = [...$rows.slice(0, i), row, ...$rows.slice(i)]; });
  };
  const rename = (text: string): void => {
    const old = $rows[0];
    $rows = [text, ...$rows.slice(1)];
    // Typing: pushes within one second with the same key merge into one step
    u.push({ label: "Rename", merge: "rename", undo: () => { $rows = [old, ...$rows.slice(1)]; }, redo: () => { $rows = [text, ...$rows.slice(1)]; } });
  };

  return (
    <div>
      <Button on:click={() => remove(0)}>Delete first</Button>
      <Button disabled={() => !u.canUndo()} on:click={() => u.undo()}>
        {() => (u.past()[0] ? `Undo: ${u.past()[0]}` : "Undo")}
      </Button>
    </div>
  );
}
```

## Common mistakes

- Pushing a step that closes over stale values: capture what the revert needs (the old value, the index) before you change
  state.
- Forgetting `redo`: a step without it can be undone, but redo does nothing for it.
- Pushing from inside an `undo` or `redo` callback: ignored on purpose; set state directly there.
- Calling `markSaved()` and then merging typing into the saved step: it is not merged, so the saved point stays reachable.
