`defineTerminalCommands(commands)` registers commands for **every `Terminal` on the page** at once and returns a function
that takes them out again. It is how a plugin or another package adds commands (`git`, `theme`, `docs`) without knowing
which terminals exist or when they are created.

## When to use

- A package or plugin should offer commands to any terminal in the app: register them once, and every current and future
  terminal can run them and list them in `help`.
- You want a command available in a playground terminal **and** in a terminal window elsewhere.
- Commands that belong to one terminal only: put them in that terminal's `commands` prop, or use `term.register(name, cmd)`
  on its API.

## How it works

The function writes each entry into a page-wide map of global commands. A terminal builds its command table when it
needs it (every time a line runs, `help` is shown or Tab is pressed), in this order: the built-ins (`help`, `clear`,
`history`), then the global commands, then the terminal's own `commands`. A later name replaces an earlier one, so **a
terminal's own command beats a global one, which beats a built-in**. Terminals that already exist see new global commands on
their next use; nothing needs re-rendering.

The returned function removes only the commands **this call added** and only if they are still the registered ones (if
someone else registered the same name after you, theirs stays). Call it when your plugin is removed. Calling
`defineTerminalCommands` with the same name again replaces the old command.

A command is the same as in a terminal's `commands`: a function `(parsed, io) => any`, or a spec with `desc`, `args`,
`options`, `sub`, `run` and `hidden`.

## Parameters

- `cmds` (`Record<string, TerminalCommand>`): command name to command.

## Returns

`() => void`: removes the commands this call registered.

## Example

```tsx
import { Terminal, defineTerminalCommands, definePlugin, ansi } from "march/ui";

// A plugin that adds a "theme" command to every terminal while it is active.
const themePlugin = definePlugin({
  id: "my.theme-command",
  activate(ctx) {
    const remove = defineTerminalCommands({
      theme: {
        desc: "Switch the page theme",
        args: [{ name: "name", required: true, choices: ["light", "dark"] }],
        run: (a, io) => {
          document.documentElement.dataset.theme = String(a.args.name);
          io.success(`theme is ${ansi.bold(String(a.args.name))}`);
        },
      },
    });
    ctx.onDispose(remove); // the command goes away with the plugin
  },
});

// Any terminal now knows "theme" (type help to see it):
<Terminal prompt="$ " welcome="[info] try: theme dark" />
```

## Common mistakes

- Expecting the commands to appear in a terminal with `builtins={false}`: that option drops only the built-ins; global commands
  still apply.
- Registering a name already used by a terminal's own `commands`: the terminal's own command wins.
- Never calling the returned remover: the commands stay after your plugin or page section is gone.
- Using it for state of one terminal (a current directory): globals are shared by all terminals; keep that state per terminal.
