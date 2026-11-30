`configureCommands` sets the global options of the command registry. Today there is one: whether the commands you define
are also listed in the command palette. Call it once at startup, before you register any command.

## Parameters

`configureCommands(config: Partial<CommandConfig>)`:

- `palette` (`boolean`, default `true`): list commands in `<CommandPalette>` (the Ctrl/Cmd+K search box). With `false` the
  registry does not connect to the palette at all, so no command appears there, whatever its own `palette` field says.
  To hide a single command, give that command `palette: false` instead.

## How it works

It calls `commandManager.configure`, which merges the option and disposes a live registry. Disposing aborts running
commands and **drops all registered commands**, so the next `command()` starts a fresh registry with the new option.
Registering first and configuring later therefore loses the commands.

## Example

```ts
import { configureCommands, command } from "march/managers";

// An app that has its own search UI and does not want the built-in palette to list commands
configureCommands({ palette: false });

command({
  id: "report.export",
  title: "Export report",
  group: "Reports",
  run: async () => { /* … */ },
});
```

## Common mistakes

- Configuring after registering: every command is dropped.
- Using it to hide one command; use that command's `palette: false`.
