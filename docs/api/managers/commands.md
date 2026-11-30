`commands` is the app's command registry seen from the outside: look up a command by id, list all of them, run one by id,
and check for keyboard shortcut conflicts. Commands are created with `command(spec)`; `commands` is how the rest of the
app finds and uses them without holding on to each object. The command palette and menus are built on the same list.

## When to use

- Run a command from code or from a place that only knows its id (a link, a server message, a test):
  `commands.run("doc.save")`.
- Build your own menu, toolbar or list from the registry: `commands.list()`.
- Show "these shortcuts clash" in a settings screen or a test: `commands.conflicts()`.
- Define a command: `command(spec)`. React to every finished run (undo, audit log): `onCommandRun(fn)`.

## Members

- `get(id)`: the `Command`, or `undefined`.
- `list()`: every registered command in registration order. **Reactive**: a list bound to it updates as commands are
  added, replaced or disposed.
- `run(id, ...args)`: runs the command. The promise rejects with `March: no command "<id>".` if there is none; for a
  known command it behaves like `command.run`: the result, or `undefined` when skipped, not permitted, unavailable or
  cancelled.
- `conflicts()`: `[{ shortcut, ids }]` for shortcuts used by more than one command (compared after normalising, so
  `"mod+s"` and `"Ctrl+S"` clash on Windows). Reactive.

## Example

```tsx
import { command, commands } from "march/managers";

command({ id: "view.zoomIn", title: "Zoom in", shortcut: "mod+=", run: () => zoom(1.1) });
command({ id: "view.zoomOut", title: "Zoom out", shortcut: "mod+-", run: () => zoom(0.9) });

// A tiny custom menu, always in sync with the registry (only permitted commands shown)
export const ViewMenu = () => (
  <ul>
    <For each={() => commands.list().filter((c) => c.visible())}>
      {(cmd) => (
        <li>
          <button disabled={() => !cmd().enabled()} on:click={() => cmd().run()}>{() => cmd().title()}</button>
        </li>
      )}
    </For>
  </ul>
);

await commands.run("view.zoomIn");   // or from anywhere that only knows the id
```

## Common mistakes

- `commands.run("typo")` rejects: wrap the call or check `commands.get(id)` first when the id is user data.
- Calling `commands.list()` outside a reactive scope and expecting it to update; read it inside a binding.
- Awaiting `run` for a skipped command and treating `undefined` as an error. It only means "nothing ran".
