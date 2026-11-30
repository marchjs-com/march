`commandItems(pick, args?)` builds the `items` of a menu from the command registry. You say which commands (a list of ids, a
group, or a filter) and get back a function that returns the menu entries; the menu calls it reactively, so commands
registered later appear, titles stay current, and entries gray out or disappear as commands become unavailable.

## When to use

- A `Menu` (or context menu, or any component taking `MenuItemSpec[]`) whose entries are commands: a File menu, an
  Edit menu, a row's actions.
- A menu that should grow when plugins or lazy modules register more commands in the same group.
- For a single entry, use `commandMenuItem()`. For a toolbar, use `CommandToolbar`.

## How it works

`pickCommands(pick)` makes a reactive list of the commands the user may see (commands failing their `can` check are
already excluded). `commandItems` returns `() => list().map((c) => commandMenuItem(c, args))`, so it re-maps whenever the
registry changes. Pass the returned function directly to `items`; do not call it yourself, or you lose reactivity.

`pick` is the same as for `CommandToolbar`: an id array (that order; unknown ids skipped), `{ group: "File" }` (commands whose
group is that name, in registration order) or a filter function.

Every entry gets the label, icon, shortcut, `danger` look, `disabled` and `hidden` state of its command, and runs it on
select. `args` is passed to every command in the list, to `run` and to the enabled check; use it when the menu belongs to a
specific item, such as a table row.

## Parameters and returns

- `pick` (`CommandPick`): ids, `{ group }`, or `(command) => boolean`.
- `args` (unknown[], default `[]`): the arguments every command receives.
- Returns `() => MenuItemSpec[]`.

## Example

```tsx
import { Menu } from "march/ui";
import { command } from "march/managers/command";
import { commandItems } from "march/managers/command/ui";

command({ id: "row.open", title: "Open", group: "Row", run: (row: Row) => openRow(row) });
command({ id: "row.delete", title: "Delete", group: "Row", danger: true, run: (row: Row) => removeRow(row) });

function RowActions(props: { row: Row }) {
  // Both commands receive props.row as their argument
  return <Menu label="Actions" items={commandItems({ group: "Row" }, [props.row])} />;
}
```

## Common mistakes

- Calling the result (`items={commandItems(...)()}`): that freezes the list. Pass the function.
- Expecting `args` to follow a signal: they are fixed when you call `commandItems`; build it where the item is known
  (inside the row component), as above.
- Mixing in non-command entries by spreading the result once: build the array inside `items={() => [...]}` and call
  the returned function there, so the list stays reactive.
