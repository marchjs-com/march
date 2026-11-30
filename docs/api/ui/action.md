`action()` defines a user command **once**: its label, what it does, and the rules around it (who may do it, whether to
ask first, whether it can be undone). You get back an object that every part of the UI can render. A button, a table row
menu, a bulk-action bar and the command palette that all show the same action behave identically: the permission check,
the confirmation dialog, the busy state, the error toast and the "Undo" toast are written in one place instead of being
copied into each click handler.

## When to use

- A command that appears in more than one place, or that is destructive, permission-controlled or undoable
  ("Delete user", "Archive", "Publish"): **action**.
- A one-off click that just changes local state (open a panel, switch a tab): a plain `on:click` handler on a `Button`.
- Rendering the action: `<ActionButton action={a} args={[row]} />`, a menu or table `actions` list, or the command
  palette. Running it from code: `await a.run(row)`.

## Parameters

`action(label, fn, options?)`

- `label`: a string or a function returning one (so it can follow the language). Also the dialog title and confirm button text.
- `fn(...args)`: does the work and may return a promise. Its result is passed to `success` and `undo`. Throwing shows an
  error toast and rethrows to the caller. With the `reason` option, the typed reason is appended as the **last** argument.
- `options`:
  - `confirm`: `true`, a message, or `(...args) => message | false`. Asks "Are you sure?" (or your text) before running.
  - `danger`: red styling on the dialog and, by itself, forces a confirmation even without `confirm`.
  - `reason`: a number (minimum characters) or `{ min, title }`. Asks for a written reason (default minimum 10) and cancels
    if the person dismisses it.
  - `undo(result, ...args)`: when set, the success toast gets an "Undo" button that calls it. The toast then shows even
    without a `success` text ("Done").
  - `can`: a permission check (see `access`): without permission `run()` shows "You are not allowed to do this." and does
    nothing; `visible()` and `allowed()` report it so menus can hide the action.
  - `key`: the shortcut shown in menus and on buttons (for example `"mod+backspace"`).
  - `icon`, `group`, `keywords`: used by buttons, menus and the palette (icon, section, search words).
  - `success`: toast text, a function `(result) => text`, or `false`/omitted for none.
  - `hidden(...args)` / `disabled(...args)`: per-call rules.
  - `id`: a stable id (default: the label, when it is a string).

## Returns

An `Action` object: `label()`, `busy()` (reactive: is it running?), `allowed()` (reactive: may the user?),
`visible(...args)`, `disabled(...args)` (true while busy or by your rule), and `run(...args)`, which resolves to the
result or to `undefined` when it was cancelled, refused, or already running. `isAction(x)` tests for one.

## How it works

`run()` goes through the same steps every time: ignore if already busy, check `can`, ask for a reason or confirmation
(the dialog code loads on first use), set `busy`, call `fn`, show the success or undo toast, and clear `busy` in a
`finally`. Because `busy` is a signal, every button showing this action shows its spinner and refuses a second click.

## Example

```tsx
import { action, ActionButton } from "march/ui";

const removeUser = action("Delete", (user) => api.users.remove(user.id), {
  danger: true,
  confirm: (user) => `Delete ${user.name}?`,
  reason: 10,                                   // fn gets (user, reason)
  undo: (_res, user) => api.users.restore(user.id),
  can: "users.delete",
  key: "mod+backspace",
  success: "User deleted",
});

export const Row = (props) => (
  <li>
    {props.user.name}
    <ActionButton action={removeUser} args={[props.user]} />
  </li>
);
```

## Common mistakes

- Combining `reason` with a `fn` that ignores its last argument: the reason is only passed on, never stored for you.
- Expecting `run()` to throw on cancel. Cancelling resolves to `undefined`; only errors from `fn` reject.
- Forgetting `args` on `ActionButton`: the action then runs with no arguments.
- Using `can` as the only protection. It hides and refuses in the UI; the server must check permission too.
