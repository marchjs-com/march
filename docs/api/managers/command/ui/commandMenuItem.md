`commandMenuItem(command, args?)` turns one command into a menu entry (a `MenuItemSpec`) for `Menu` and other menu-like
components. The entry shows the command's title, icon and shortcut, grays out when the command cannot run, hides when the
user lacks permission, and runs the command when picked. It is the single-command building block under `commandItems()`.

## When to use

- You build a menu by hand and want one or two entries to be commands, mixed with ordinary items.
- You need to adjust one entry after conversion (add a `divider`, change the label).
- For a whole group or list of commands, use `commandItems()`. For a toolbar button, use `CommandButton`.

## How it works

It takes a `Command` object (what `command()` returns, or one from `commands.list()`) and returns a plain object whose
fields are functions or values the menu reads reactively:

- `label`: `() => command.title()`, so a changing title (such as "Undo: Rename") updates in place;
- `icon`: the command's `icon`; `shortcut` only when the command has one, shown as a hint next to the label;
- `danger`: true only for a `danger` command;
- `disabled`: `() => !command.enabled(...args)` (the `when` check, busy state);
- `hidden`: `() => !command.visible()` (the `can` permission);
- `onSelect`: runs `command.run(...)`. Arguments given by the menu at selection time win; if the menu gives none, the `args`
  you passed to `commandMenuItem` are used. A rejected command is swallowed here; the command reports its own error.

The shortcut text is only a label. The key itself is bound by `bindCommandKeys()`.

## Parameters and returns

- `c` (`Command`): the command to show.
- `args` (unknown[], default `[]`): arguments for `run` and `enabled`.
- Returns a `MenuItemSpec`.

## Example

```tsx
import { Menu } from "march/ui";
import { commands } from "march/managers/command";
import { commandMenuItem } from "march/managers/command/ui";

function FileMenu() {
  const save = commands.list().find((c) => c.id === "doc.save")!;
  return (
    <Menu
      label="File"
      items={() => [
        commandMenuItem(save),
        { label: "Print…", onSelect: () => window.print() }, // an ordinary entry next to it
      ]}
    />
  );
}
```

## Common mistakes

- Converting a command at module load, before it is registered: look it up lazily, or use `commandItems()`, which follows
  the registry.
- Expecting `args` to be re-read: they are fixed when you call `commandMenuItem`; build the item again to change them.
