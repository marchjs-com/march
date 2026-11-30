`commandBinding(item)` connects a toolbar or status-bar item to a command and returns a set of reactive readers (`label()`,
`icon()`, `disabled()`, `run()` and so on) that the component uses to draw and run the item. It is an internal building
block for bar components such as `OverflowToolbar` and `StatusBar`, which accept items shaped like
`{ command: "doc.save" }`. In application code you pass such items to those components; you rarely call
`commandBinding` yourself, unless you write your own bar component.

## When to use

- Writing a component whose items may name a command and may override parts of it.
- In an app, prefer `CommandButton` or `CommandToolbar` for buttons and `commandItems()` for menus.

## How it works

`item` is an object with an optional `command` (id) and optional overrides: `label`, `icon`, `shortcut`, `disabled`,
`onSelect`. The result reads the command from the registry each time (reactive: a command registered later is picked up)
and applies this precedence: fields of `item` win over the command's.

- `label()`: `item.label` (value or function), else the command's title, else the command id, else `""`.
- `icon()`: `item.icon`, else the command's icon.
- `shortcut()`: `item.shortcut`, else the command's shortcut.
- `disabled()`: true when `item.disabled` is truthy, or when `item.command` is set and the command is missing or not
  `enabled()`.
- `hidden()`: true when the item has a command that exists but is not `visible()` (the user lacks permission). A missing
  command does not hide the item; it is shown disabled.
- `busy()`: the command's busy state (false without a command).
- `run()`: calls `item.onSelect` when given, otherwise `command.run()`; a failed command never throws here.

## Parameters and returns

- `item`: `{ command?, label?, icon?, shortcut?, disabled?, onSelect? }`.
- Returns a `CommandBinding`: `{ label, icon, shortcut, disabled, hidden, busy, run }`, each a function.

## Example

```tsx
import { commandBinding } from "march/managers/command/ui";
import { Button } from "march/ui";

// A tiny bar component: each item may name a command and override its label
function Bar(props: { items: { command: string; label?: string }[] }) {
  return (
    <div>
      <For each={() => props.items}>
        {(item) => {
          const b = commandBinding(item());
          return (
            <Button disabled={b.disabled} loading={b.busy} on:click={b.run}>
              {b.label}
            </Button>
          );
        }}
      </For>
    </div>
  );
}
```

## Common mistakes

- Expecting a command and an `onSelect` to both run: `onSelect` replaces the command's run.
- Using a missing id and expecting the item to vanish: it stays visible, disabled, with the id as its label.
