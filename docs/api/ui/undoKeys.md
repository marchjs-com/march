`undoKeys(e, stack)` is the keyboard half of undo for an editor: call it from a `keydown` handler and it recognises the
three keys people press, runs the matching step on your undo stack and tells you whether it handled the event. It saves
every editor from writing the same three comparisons (and getting ⌘ versus Ctrl wrong).

## When to use

- A custom editor (canvas, tree, rich text) that has its own focus and its own history: `undoKeys` in its `onKeyDown`.
- The whole app shares one history and you want toolbar buttons, menu items and the shortcuts together: **undoCommands()**
  from `march/managers` registers all of that page-wide, so you do not need `undoKeys`.
- Only a button pair in a toolbar: the **UndoRedo** component.
- A single arbitrary key: **matches**.

## How it works

The primary modifier is Ctrl or ⌘ (`isMod`); Alt must not be held. With that, the event's key decides:

- `mod+Z` undoes.
- `mod+Shift+Z` redoes.
- `mod+Y` redoes (without Shift).

For any of these it calls `e.preventDefault()` (so the browser's own text undo does not also run), calls
`stack.undo()` or `stack.redo()` (the result is not awaited) and returns `true`. For every other key it does nothing and
returns `false`. It is a pure function: no registration, nothing to clean up.

## Parameters

- `e` — the `KeyboardEvent` from your handler.
- `stack` — an `UndoTarget`: any object with `undo()` and `redo()`, such as `undoStack()` or `undoHistory()` from
  `march/managers`. `null` or `undefined` is allowed: the keys are still swallowed and recognised, but nothing runs (handy
  while the stack is not created yet).

## Returns

`true` when the key was undo or redo (the event is already prevented), `false` otherwise.

## Example

```tsx
import { undoHistory } from "march/managers";
import { undoKeys } from "march/ui";

function Board() {
  // a private history for this board, separate from the app's
  const history = undoHistory();
  let $cards: string[] = [];

  const onKeyDown = (e: KeyboardEvent) => {
    // mod+Z, mod+Shift+Z and mod+Y are handled here
    if (undoKeys(e, history)) return;
    if (e.key === "Enter") {
      const added = "Card " + ($cards.length + 1);
      history.run("Add card", () => { $cards = [...$cards, added]; }, () => { $cards = $cards.slice(0, -1); });
    }
  };

  return <div tabIndex={0} onKeyDown={onKeyDown}>{$cards.join(", ")}</div>;
}
```

## Common mistakes

- Calling it from a handler on an element that never has focus: `keydown` only reaches the focused element and its
  ancestors.
- Handling the keys twice, once with `undoKeys` and once with `undoCommands()`: one undo then steps back two steps.
- Checking `stack.canUndo()` first and skipping the call: `undoKeys` must run to stop the browser's own undo; the stack's
  `undo()` already does nothing when its history is empty.
