`disposeCommands()` shuts the command manager down. The command manager is the registry of everything a user can do
(Save, Export, Open settings) that menus, toolbars, buttons and the command palette share. `disposeCommands()` cancels
running commands, **removes every registered command**, and forgets the instance. It returns nothing.

## When to use

- Test clean-up: commands registered by one test must not collide with the next (a duplicate id replaces the old
  command, which hides mistakes).
- Switching the whole command set, for example on sign-out, then registering the new user's commands.
- Changing the `palette` option: **configureCommands** disposes for you.

## How it works

When an instance is alive it aborts the `signal` of every running command, stops listing commands in the command
palette, empties the command list and clears the `onCommandRun` history hooks. After that, `commands.get("doc.save")`
is `undefined` and `commands.run("doc.save")` rejects with "no command". Commands registered with `command(...)`
inside a component are removed with that component anyway; the ones you registered at module level are not
re-registered by the next instance: they are gone until you call `command(...)` again. A button bound to a
disposed command keeps its old object.

## Example

```ts
import { command, commands, disposeCommands } from "march/managers";

command({ id: "doc.save", title: "Save", shortcut: "mod+s", run: async ({ signal }) => api.save({ signal }) });
console.log(commands.list().length);   // 1

disposeCommands();                     // running saves are aborted, the list is empty
console.log(commands.get("doc.save")); // undefined

// register again for the next user
command({ id: "doc.save", title: "Save", run: async () => api.save() });
```

## Common mistakes

- Calling `configureCommands` late in startup: it silently drops commands already registered. Configure first.
- Assuming module-level commands come back: register them again, for example from a function you call after sign-in.
