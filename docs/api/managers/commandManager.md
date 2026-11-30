`commandManager` is the lifecycle handle of the command registry. The registry is one shared instance, created lazily on
first use; `commandManager` holds it. Application code uses `command()` to define commands, `commands` to find and run
them, and `configureCommands()` for the one global option.

## When to use

- Define: `command`. Find, list, run: `commands`. History hook: `onCommandRun`. Options: `configureCommands`.
- Check whether the registry exists, read its option, or reset everything in a test: `commandManager`.

## Members

- `name`: `"command"` (events `command:start`, `command:register`, `command:run`, `command:done`, `command:cancel`,
  `command:error`, `command:dispose`).
- `get()`: the registry (`register`, `get`, `list`, `run`, `conflicts`, `onRun`), created now if needed.
- `alive()`: whether it exists.
- `config()`: `{ palette: true }`: whether commands are listed in `<CommandPalette>`.
- `configure(partial)`: merge options. A live registry is disposed: **every registered command is dropped**.
- `dispose()`: aborts running commands, unregisters from the palette, empties the registry and the history hooks.

## Example

```ts
import { command, commands, commandManager, configureCommands } from "march/managers";

configureCommands({ palette: false });           // no command appears in the palette

command({ id: "app.ping", title: "Ping", run: () => "pong" });
console.log(commands.list().length);             // 1
console.log(commandManager.config().palette);    // false

// In a test: forget every command
commandManager.dispose();
console.log(commands.list().length);             // 0
```

## Common mistakes

- Calling `configureCommands` or `dispose` after registering commands: they are all removed, and the buttons built with
  `command:id` keep pointing to commands that no longer exist. Configure first, register after.
- Expecting events on `commandManager`: listen with `onManager("command:*", fn)`.
