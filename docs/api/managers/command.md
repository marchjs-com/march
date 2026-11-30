`command(spec)` defines one user action, such as "Save", "Open settings" or "Delete project", **once**, and registers it in
the app's command registry. Everything that shows or triggers that action then uses the same object: a toolbar button, a
menu item, the command palette, a keyboard shortcut. They all share one title, one permission rule, one "can I run this
now?" rule, one "busy" state and one shortcut, so the Save button cannot be enabled while the Save menu item is
disabled.

## When to use

- An action that appears in more than one place, has a shortcut, or must be searchable in the command palette.
- An action that needs a permission check, an availability rule or a busy state that all its buttons must follow.
- An async action that should be cancellable or must not run twice at once.
- A one-off click handler on a single button: plain `on:click` is simpler. For an action with confirmation, toasts and
  undo, see `action()`; commands can wrap one.

## How it works

`command(spec)` returns a `Command` and adds it to the registry. The `spec`:

- `id` (required): unique, like `"doc.save"`. Registering an id again replaces the older command (with a DEV warning).
- `title` (required): text, or a function (as in the example) so it follows the language. `description`, `keywords`
  (extra search words), `group` (menu/palette section), `icon`, `danger` are shown by the UI.
- `shortcut`: a combo such as `"mod+s"` (`mod` is Cmd on Mac, Ctrl elsewhere). Here it is only **declared** and shown;
  March warns in DEV when two commands share one and `commands.conflicts()` lists them. Binding the keys is done by
  `bindCommandKeys()` from `march/managers/command/ui`.
- `can`: a permission check (see `access`). A command the person may not run is **hidden everywhere**.
- `when(...args)`: availability, reactive. False means shown but **disabled**.
- `concurrency`: what a second `run()` does while one is going: `"ignore"` (default), `"restart"` (cancel the first,
  start again) or `"parallel"`.
- `palette`: `false` keeps it out of the command palette (default listed).
- `run(ctx, ...args)`: does the work, sync or async. `ctx` has `id`, `args` and a `signal` (an `AbortSignal`; pass it to
  `fetch`).

The returned `Command`: `title()`, `busy()` (running now, reactive), `visible()` (`can` passes), `enabled(...args)`
(visible, `when` passes, not busy unless parallel), `run(...args)`, `cancel()`, `dispose()`.

`run` resolves to the result, or to `undefined` if it was skipped (not permitted, unavailable, ignored while busy) or
cancelled. An error from `run` rejects the promise. A command made inside a component is removed when it is disposed.

Use it in markup with the `command:id` directive: `<button command:doc.save>`: a click runs it, `disabled` follows
`enabled()`, `aria-busy` follows `busy()`, `hidden` follows `visible()`, and `aria-keyshortcuts` is set.

## Example

```tsx
import { command, commands } from "march/managers";
import { t } from "march";

let $dirty = false;

const save = command({
  id: "doc.save",
  title: () => t`Save`,
  group: "File",
  shortcut: "mod+s",
  can: "docs.edit",                         // hidden for people without this permission
  when: () => $dirty,                       // disabled while there is nothing to save
  concurrency: "ignore",                    // a second Ctrl+S while saving does nothing
  run: async ({ signal }) => {
    const res = await fetch("/api/doc", { method: "POST", body: "{}", signal });
    $dirty = false;
    return res.ok;
  },
});

export const Toolbar = () => (
  <div>
    <button command:doc.save>Save</button>
    <span>{() => (save.busy() ? "Saving…" : "")}</span>
  </div>
);

await commands.run("doc.save");              // the same action, from code
```

## Common mistakes

- Registering a command inside a component that renders many times without a stable id: each render replaces the previous
  one. Define commands at module level or once per app.
- Using `command:doc.save` before the command is registered: it throws ("no such command"). Register first.
- Expecting `shortcut` to bind the key by itself. It is metadata here; call `bindCommandKeys()`.
- Ignoring the `signal`: `cancel()` and `"restart"` then cannot stop your request.
