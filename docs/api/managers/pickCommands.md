`pickCommands(pick)` returns a reactive list of registered commands chosen by id, by group or by your own filter. It is
how a toolbar, a menu or a context menu says "show these commands" without copying them: the entries stay the same
objects as in the palette, so permission, busy state and shortcut are shared.

## When to use

- A toolbar with a fixed set of commands: `pickCommands(["doc.save", "doc.undo"])`.
- A menu for a whole group: `pickCommands({ group: "File" })`.
- A custom selection: `pickCommands((c) => c.spec.danger === true)`.
- To run a command by id with no UI, use `commands.run("doc.save")`.

## Parameters

`pick` is one of:

- an array of ids: the result keeps your order and silently skips ids that are not registered or not permitted;
- `{ group }`: every permitted command whose `spec.group` equals that string exactly, in registration order;
- a function `(command) => boolean`: applied to the permitted commands in registration order.

## Returns

An accessor `() => Command[]` with an extra `.peek()` that reads without tracking. It is reactive: when a command is
registered or removed, or when permission changes, anything that read it re-runs.

## How it works

The list starts from `commands.list()` filtered by `visible()`, so commands the user may not run (`can` fails) are never
in it. It does not look at `when`: a command that is merely unavailable right now stays in the list, and the button or
menu item built from it shows as disabled through `command.enabled()`.

## Example

```tsx
import { pickCommands, command } from "march/managers";

command({ id: "doc.save", title: "Save", group: "File", shortcut: "mod+s", run: async () => {} });
command({ id: "doc.print", title: "Print", group: "File", run: () => window.print() });

export function FileBar() {
  const items = pickCommands({ group: "File" });
  return (
    <div role="toolbar">
      <For each={items}>
        {(c) => <button on:click={() => c().run()} disabled={!c().enabled()}>{c().title()}</button>}
      </For>
    </div>
  );
}
```

## Common mistakes

- Expecting commands you may not run to appear disabled: they are hidden entirely.
- Passing the array inline in a way that changes each render: create the pick once.
- Calling the result like a value (`items.length`): call it, `items()`.
