`undoHistory()` creates a separate undo/redo history that belongs to one thing: a text editor, a drawing canvas, a form
builder. It is the same engine the app-wide `UndoManager` runs on, but it is not connected to the command registry or
to the managers channel, so what you push into it never shows up in the application's global undo.

## When to use

- A component that undoes only its own changes (Ctrl+Z inside one editor while the rest of the app has its own
  history): **`undoHistory()`**.
- The app-wide "Undo" that commands, menus and the toolbar share: use the **UndoManager** (`undo` in
  `march/managers`) instead.

## How it works

You push **steps**: `{ label, undo, redo?, merge? }`. Each step stays on the `past` list; `undo()` runs the newest
step's `undo` and moves it to `future`; `redo()` moves it back and runs its `redo`. Pushing a new step clears `future`
(a new edit ends the redo branch).

- **Merging.** Steps with the same `merge` key pushed within `mergeMs` of each other collapse into one step, so ten
  keystrokes are one undo. The merged step keeps the first `undo` and takes the newest label and `redo`. A step is
  never merged into the step that is the saved point.
- **Transactions.** `transaction(label, fn)` turns every push made inside `fn` into one step (undone in reverse order).
  A nested transaction becomes part of the outer one.
- **Saved point.** `markSaved()` remembers where the file was saved; `atSaved()` is true while the history is back at
  that point, which is what a "dirty" indicator needs.
- **Replay is silent.** While an `undo` / `redo` function runs, pushes are ignored, so an undo that changes state does
  not record itself again. `undo()` and `redo()` return a promise (the functions may be async) that resolves to
  `false` when there was nothing to do.
- `past` and `future` are accessors holding the labels (newest first) and `canUndo()` / `canRedo()` are reactive, so a
  toolbar can bind to them.

## Parameters

`undoHistory(config?)` takes a partial config:

- `limit` — steps kept; the oldest is dropped. Default `100`.
- `mergeMs` — merge window in milliseconds for steps with the same `merge` key. Default `1000`.
- `commands` — only meaningful for the app-wide manager; it is `false` here and has no effect.

## Returns

An `UndoStack`: `push`, `run`, `transaction`, `undo`, `redo`, `canUndo`, `canRedo`, `past`, `future`, `markSaved`,
`atSaved`, `clear`, `dispose`. `run(label, apply, revert, merge?)` runs `apply` now and records it with `revert` as the
undo; `clear()` empties both lists and the saved point; `dispose()` does nothing for a separate history.

## Example

```tsx
import { undoHistory } from "march/managers/undo";

function Notes() {
  let $text = "";
  const history = undoHistory({ mergeMs: 800 });

  const setText = (next: string) => {
    const prev = $text;
    $text = next;
    // Typing within 800 ms merges into one step: undo goes back to the text before the first keystroke
    history.push({ label: "Typing", merge: "typing", undo: () => { $text = prev; }, redo: () => { $text = next; } });
  };

  return (
    <div>
      <textarea value={$text} on:input={(e) => setText((e.target as HTMLTextAreaElement).value)} />
      <button disabled={!history.canUndo()} on:click={() => history.undo()}>Undo</button>
      <button disabled={!history.canRedo()} on:click={() => history.redo()}>Redo</button>
    </div>
  );
}
```

## Common mistakes

- Pushing a step without `redo`: undo works, but redo then runs nothing for that step. Give `redo` (or use `run`).
- Forgetting that merged steps keep only the first `undo`: its closure must restore the state from before the whole
  burst, as `prev` does above.
- Expecting the history to reach other histories: it is isolated by design; use the `UndoManager` for the shared one.
