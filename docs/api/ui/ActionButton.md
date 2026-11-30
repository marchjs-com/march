`ActionButton` draws an `action()` as a button. An action (from `march/ui`) is one object that describes a user command:
its label, the function that does the work, and the rules around it (permission check, "Are you sure?" confirmation,
a reason prompt, success and error toasts, undo). `ActionButton` reads all of that from the action, so you do not
repeat it at every place the command appears: the same `remove` action behaves identically as a button in a table row,
an entry in a `Menu` and a command in the palette.

## When to use

- You defined the command with `action(label, fn, options)`: **ActionButton**. You get hiding, busy state,
  confirmation and toasts for free.
- A table's row or bulk action that is a plain object `{ label, run, visible?, disabled?, busy?, opts? }`: also
  **ActionButton** (it accepts that shape too).
- A one-off click handler with no guard or toast: a plain **Button** with `on:click` is simpler.
- Several actions behind one trigger: a **Menu** with `items={[edit, remove]}` (it accepts actions too).

## How it works

`ActionButton` returns a reactive function, not a fixed element. Each time something it reads changes (the action's
visibility, its `args`), it decides again what to draw:

- No `run` function on `action` (for example `action={null}`): nothing is drawn.
- `action.visible(...args)` returns false (an `action()` with `can` the user does not have, or a `hidden` option that
  says so): nothing is drawn. The button disappears instead of showing something the user may not press.
- Otherwise it draws a `Button` whose `loading` follows `action.busy()` and whose `disabled` follows
  `action.disabled(...args)`. While an `action()` runs, it is both busy (spinner, `aria-busy`) and disabled, so a
  second click cannot start it twice.

A click calls your own `onClick` first (handy to close the menu the button sits in), then `props.run` if you gave
one, else `action.run(...args)`. `action.run` does the confirmation, the reason prompt, the busy state and the toasts.
When it resolves, `onDone(result)` is called; the result is `undefined` when the user cancelled the confirmation.
When it throws, the action has already shown an error toast, and `onError(error)` is called; the error does not
escape further.

The label is the action's label unless you pass children. When the action has a keyboard shortcut (`opts.key`, for
example `"mod+backspace"`), the button's `title` shows it ("Delete (Ctrl+Backspace)"); the button only shows the
shortcut, it does not bind the key. Every attribute ActionButton does not use (`role`, `title`, `data-*`, `aria-*`,
`on:click`) goes to the underlying Button.

## Props

- `action` — required. An `action()` object, or a plain `{ label, run, visible?, disabled?, busy?, opts? }` where
  `label` is a string or a function and `opts` may carry `danger`, `icon` and `key`.
- `args` — the arguments passed to `run`, `visible` and `disabled`: an array (`[row]`) or a function returning one
  (`() => [$selected]`). Default: no arguments.
- `run` — a function that runs instead of `action.run`, with the same arguments (a table's bulk run that clears the
  selection afterwards). Note that it bypasses the action's confirmation and toasts unless it calls `action.run`
  itself.
- `variant` — the Button look. Default: `"danger"` when the action is marked `danger`, otherwise `"secondary"`.
- `size` — `"sm"`, `"md"` (default) or `"lg"`.
- `icon` — the leading icon. Default: the action's own `opts.icon`.
- `iconOnly` — `true` draws only the icon; the label becomes the `aria-label`, so the button keeps its name.
- `spinner`, `shape`, `block`, `class` — passed to Button, same meaning as there.
- `onDone(result)` — called after the action ran (with `undefined` when it was cancelled).
- `onError(error)` — called when the action threw.
- `children` — a label that replaces the action's label.

## Events

Pass `onClick` / `on:click` as on any button. `onClick` runs before the action; `onDone` and `onError` report how the
action ended.

## Example

```tsx
import { ActionButton, action } from "march/ui";
import { trash, archive } from "march/icons";

type Doc = { id: string; title: string };

// defined once, used in rows, menus and the palette
const remove = action("Delete", (doc: Doc) => api.delete(doc.id), {
  danger: true, icon: trash, key: "mod+backspace",
  confirm: (doc) => `Delete "${doc.title}"?`,
  success: "Deleted",
  can: "docs.delete", // hidden for users without this permission
});

function DocRow(props: { doc: Doc; onArchive: (doc: Doc) => void }) {
  return <li class="row">
    <span>{props.doc.title}</span>
    {/* danger look comes from the action; spinner while api.delete runs */}
    <ActionButton action={remove} args={[props.doc]} size="sm" iconOnly />
    {/* a plain action object works too */}
    <ActionButton action={{ label: "Archive", run: props.onArchive, opts: { icon: archive } }}
      args={() => [props.doc]} variant="ghost" size="sm" onDone={() => console.log("archived")} />
  </li>;
}
```

## Accessibility and keyboard

It is a native `<button>` (through Button): focusable, activated with Enter and Space, `aria-busy` while the action
runs. With `iconOnly` the action's label is the accessible name. A button the user may not use is removed rather than
disabled, so screen readers do not announce a control that can never work.

## Common mistakes

- Building it with `h(ActionButton, { args: [row()] })` in plain code: there the array is read once. Pass
  `args: () => [row()]` so the button follows the current row (in March JSX, `args={[$row]}` is already a live getter).
- Calling `remove.run(row)` inside `onClick` as well: the action then runs twice. The button already runs it.
- Expecting `title` to bind the shortcut: `opts.key` is only displayed; register the key with a command or a hotkey.
- Giving `run` and expecting the confirmation dialog: `run` replaces `action.run`, including its guards.
