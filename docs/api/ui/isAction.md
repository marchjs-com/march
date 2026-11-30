`isAction(value)` tells you whether a value is an `action()` object, the guarded user command March renders in buttons,
menus, table rows and the command palette. It is a type guard: when it returns `true`, TypeScript treats the value as
an `Action`.

## When to use

- A prop or list that accepts either an action or something else (a plain menu item, a function): branch on
  `isAction(item)` to decide how to draw or run it.
- Writing a component that takes `items: (Action | MyItem)[]` and wants to call `action.run()` for actions only.
- Creating an action: that is `action(label, fn, options)`; `isAction` only recognises the result.
- Running one: `action.run(...args)` (confirmation, permission check, busy state, toasts and undo happen inside).

## How it works

Every action carries the marker `kind: "march.action"`. `isAction` returns `true` exactly when the value is an object
(or function) whose `kind` is that string; for `null`, `undefined`, strings, numbers or ordinary objects it returns
`false` without throwing. It does not check the other methods, so an object you wrote by hand with the same `kind`
passes.

## Parameters

- `value` — anything.

## Returns

`true` when the value is an action, narrowing its type to `Action`; otherwise `false`.

## Example

```tsx
import { action, isAction, Button, type Action } from "march/ui";

const remove = action("Delete", (id: string) => api.remove(id), { danger: true, confirm: "Delete it?" });

type Item = Action | { label: string; run: () => void };

function Toolbar(props: { items: Item[] }) {
  return <div class="toolbar">
    <For each={props.items}>{(item) => isAction(item())
      // an action knows its label, whether it is allowed and busy
      ? <Button disabled={(item() as Action).busy()} on:click={() => (item() as Action).run()}>{(item() as Action).label()}</Button>
      : <Button on:click={(item() as { run: () => void }).run}>{(item() as { label: string }).label}</Button>}
    </For>
  </div>;
}
```

## Common mistakes

- Checking `typeof item === "function"`: an action is an object, not a function.
- Using `isAction` as a permission check: it only says what the value is; `action.allowed()` says whether the user may
  run it.
