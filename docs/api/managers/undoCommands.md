`undoCommands()` registers two commands, `edit.undo` and `edit.redo`, in the command registry and wires them to the app's
undo stack. Once registered they show up in the command palette, in menus built with `commandItems()`, in toolbars built
with `CommandToolbar`, and respond to their shortcuts (`mod+z` and `mod+shift+z`) after `bindCommandKeys()`. It also
starts the undo manager, so recording begins at this call.

## When to use

- You want undo and redo in a menu, palette or toolbar without writing the buttons and enabled states yourself.
- You want the shortcuts to follow the app's command system (one place to list, rebind and show them).
- For your own button, you can instead call `undoStack().undo()` directly.

## How it works

It returns `[undoCommand, redoCommand]`, both made with `command()`, so they belong to the current owner and are
unregistered when it is disposed. Call it once, in your app shell. Each command:

- `edit.undo`: title is `Undo: <label of the newest step>` or just `Undo` (translated through March i18n);
  `when` is `canUndo()`, so it is disabled when there is nothing to undo; runs `undo()`.
- `edit.redo`: the same with the next step to redo and `canRedo()`.

`group` (default `"Edit"`) is the group name under which menus and palettes list them. Titles are reactive, so a
`CommandButton` for `edit.undo` always shows what it would undo.

## Parameters and returns

- `group` (string, default `"Edit"`): the command group.
- Returns the two `Command` objects, in the order undo, redo.

## Example

```tsx
import { undoCommands, undoStack } from "march/managers";
import { Menu } from "march/ui";
import { commandItems, bindCommandKeys, CommandToolbar } from "march/managers/command/ui";

function EditorShell() {
  undoCommands("Edit");   // register edit.undo / edit.redo
  bindCommandKeys();      // make mod+z and mod+shift+z work

  // A step recorded by hand; the toolbar buttons enable themselves
  undoStack().push({ label: "Bold", undo: () => {}, redo: () => {} });

  return (
    <div>
      <Menu label="Edit" items={commandItems({ group: "Edit" })} />
      <CommandToolbar pick={["edit.undo", "edit.redo"]} iconOnly />
    </div>
  );
}
```

## Common mistakes

- Calling it in a component that re-renders often, or in several components: a second call replaces the commands of the
  same id; call it once at the shell level.
- Expecting shortcuts without `bindCommandKeys()`: registering a command does not listen to the keyboard by itself.
- Mixing in a separate `undoHistory()` and expecting these commands to drive it: they drive the app's `undoStack()` only.
