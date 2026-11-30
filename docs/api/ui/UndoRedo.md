`UndoRedo` is the pair of ↶ / ↷ buttons in an editor's toolbar. You connect it to an undo history and it does the rest:
each button is disabled when there is nothing to undo or redo, its accessible name says which step it would affect
("Undo: Rename"), and its tooltip adds the keyboard shortcut written for the platform ("Undo: Rename (Ctrl+Z)", ⌘Z on
macOS). The two buttons sit in a group named "History". Every text, icon, the size, which buttons appear and the
shortcut text can be changed.

## When to use

- An editor, form builder or canvas that keeps an undo history: **UndoRedo** in its toolbar.
- A single "Undo" after one destructive action (a deleted row): the undo button of the success toast (an `action()`
  with `undo`) fits better than a permanent pair.
- A larger toolbar that must fit any width: put the undo / redo **commands** (`undoCommands()` of
  `march/managers/undo`) into an `OverflowToolbar`.

## How it works

`UndoRedo` runs once and returns a `<span role="group" class="m-undo-redo">` with one `IconButton` per entry of
`actions` (default undo, then redo). There are two ways to feed it:

- **`history`**: any object with `canUndo()`, `canRedo()`, `undo()`, `redo()` and optionally `past()` / `future()`
  (step labels, newest first). The app-wide `undoStack()` and a local `undoHistory()` from `march/managers/undo` have
  exactly this shape, and their methods are reactive, so the buttons follow the history by themselves.
- **four props**: `canUndo`, `canRedo` (booleans or accessors) and `onUndo`, `onRedo` (handlers), for an editor that
  keeps its own history.

You can mix them: a prop wins over the matching part of `history`. For each button:

- **disabled** when `disabled` is true, or when `canUndo` / `canRedo` (or the history's) is false;
- **pressed** runs `onUndo` / `onRedo` if given, else `history.undo()` / `history.redo()`;
- **name** is the label ("Undo", "Redo", translated, or yours from `labels`) plus ": " and the step name, which comes
  from `steps` if given, else from the first entry of `history.past()` / `history.future()`. `steps={false}` never adds
  it;
- **tooltip** (`title`) is the name plus the shortcut in parentheses: by default `mod+z` and `mod+shift+z`, shown as
  Ctrl / ⌘ for the platform.

The component only **shows** the shortcut. Binding the keys is the editor's job (`undoKeys()` from `march/ui` handles
mod+Z, mod+Shift+Z and mod+Y in one call, or use a `keydown` handler or `key()`).

## Props

- `history` — an undo history: `{ canUndo, canRedo, undo, redo, past?, future? }`.
- `canUndo`, `canRedo` — whether each step is possible (boolean or accessor). Default: from `history`.
- `onUndo`, `onRedo` — handlers. Default: `history.undo` / `history.redo`.
- `actions` — which buttons, in this order: `["undo", "redo"]` (default), `["undo"]`, `["redo", "undo"]`…
- `labels` — `{ undo?, redo?, group? }`: your own names (strings or accessors). Defaults "Undo", "Redo", "History"
  (translated).
- `steps` — `{ undo?, redo? }`: the step names to show after the label (strings or accessors; `null` shows none), or
  `false` to never show step names.
- `shortcuts` — `true` (default: `mod+z`, `mod+shift+z`), `false` (no shortcut in the tooltip), or
  `{ undo?, redo? }` with your own combos.
- `icons` — `{ undo?, redo? }`: your own icons. Default: the undo / redo arrows (mirrored in right-to-left text).
- `size` — `"xs"`, `"sm"`, `"md"` or `"lg"` (IconButton sizes; default IconButton's `md`). Reactive.
- `disabled` — `true` turns both buttons off, e.g. a read-only editor.
- `partClass` — `{ undo?, redo? }`: an extra class on one button, for a host that styles by its own class names.
- `class` — extra classes on the group. `m:color` tints the icons.

## Example

```tsx
import { For } from "march";
import { UndoRedo, Button, key } from "march/ui";
import { undoHistory } from "march/managers/undo";

function TaskBoard(props: { initial: string[] }) {
  let $tasks = props.initial;
  const history = undoHistory();
  const remove = (name: string) => {
    const before = $tasks;
    // do it now and record it: the step label shows as "Undo: Remove task"
    history.run("Remove task", () => { $tasks = $tasks.filter((t) => t !== name); }, () => { $tasks = before; });
  };
  // the component only shows the shortcuts; the board binds them
  key("mod+z", () => history.undo());
  key("mod+shift+z", () => history.redo());
  return <section class="board">
    <div class="bar"><UndoRedo history={history} size="sm" /></div>
    <ul>
      <For each={$tasks}>{(t) => <li>{t()} <Button variant="link" on:click={() => remove(t())}>Remove</Button></li>}</For>
    </ul>
  </section>;
}
```

## Accessibility and keyboard

The pair is a `role="group"` named "History" (or `labels.group`). Each button is a native IconButton with an
accessible name that includes the step ("Undo: Rename"); the tooltip adds the shortcut. A button with nothing to do is
disabled rather than hidden, so the layout does not jump and users learn where the controls are. Tab, Enter and Space
work as on any button.

## Common mistakes

- Expecting Ctrl+Z to work because the tooltip shows it: bind the keys in the editor.
- Passing `canUndo={history.canUndo()}` in plain code: that is a one-time value. Pass `history`, or an accessor.
- Giving `onUndo` without `canUndo`: with no `history`, `canUndo` is unknown and the button stays disabled.
