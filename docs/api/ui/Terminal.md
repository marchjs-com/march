`Terminal` is a **command line inside your page**: the person types a command, presses Enter, and your handler prints
coloured text, tables, progress bars or any March component below it. Use it for a playground console, a developer
tool, an admin panel or a product demo. It is not a real shell: it runs only the commands **you** define.

## When to use

- A console where people run commands you provide (`deploy staging`, `user add Ada`).
- A read-only log that your app writes to (build output, a server's lines): set `readonly`.
- A REPL: give a `fallback` that evaluates any line that is not a command.
- A terminal in a movable window: **TerminalWindow**.
- For a chat-like or form-like input, use ordinary inputs; a terminal is for text commands.

## How it works

`Terminal` runs once and returns its element. It keeps a scrolling output area, the input line (prompt, field and its own
blinking cursor) and a history.

- **Commands** are a map from name to either a function `(parsed, io) => …` or a spec: `desc`, typed `args`, `options`,
  `sub` (sub-commands) and `run`. The line is split into words (`tokenizeCommand`: quotes keep spaces, `\` escapes), then
  checked against the spec (`parseArgs`). A missing or wrong value prints a readable error and the usage line instead of
  running. A spec without `run` prints its usage and sub-command names.
- **Built-ins**: `help [command]`, `clear` (Ctrl+L) and `history`. Commands registered with `defineTerminalCommands` are on
  every terminal of the page. Your `commands` win over both when names clash. `builtins={false}` drops the built-ins.
- **Handlers** may be async. While one runs the terminal is "busy" (new Enter is ignored). **Ctrl+C** aborts: `io.signal`
  becomes aborted, a `^C` line is printed, and a pasted multi-line block stops. An error thrown by a handler is printed in
  red (unless it was aborted).
- **`io`** is what a handler prints with: `print(text, { tone, color, bold })` (ANSI codes, `[ok] [warn] [err] [info]` tags
  at the start of a line, or any node), `success / warn / error / info`, `link(text, href)`, `table(rows, columns?)`,
  `json(value, open?)`, `progress(label)` (returns `set(fraction)`, `done`, `fail`), `spinner(label)` (`done`, `fail`),
  `clear()`, `signal`, and `term` (the terminal API). No HTML is ever parsed, so output is safe under a strict CSP.
- **Input keys**: Enter runs; ↑ ↓ walk the history; Ctrl+R searches it; Tab completes command names, sub-commands, `choices`
  and `--options`; Ctrl+C aborts; Ctrl+L clears; Ctrl+U clears the line; Home / End move. Pasting several lines runs them
  one by one.
- **History** holds the last 500 lines; with `persist="demo"` it is saved in localStorage under `m.term.demo`. Output keeps
  at most `maxLines` (default 2000) rows; older ones drop.
- **Scrolling** follows the bottom while you read the newest lines, also when an answer grows later (a table, a progress
  bar). Scroll up and it stops following until you return to the bottom or run a command.
- **Look**: `scheme` (`"auto"` default: a very dark charcoal tinted by the theme's colour; `"surface"`: the page's own
  surfaces; `"dark"`, `"light"`, or your own `{ bg, fg, cursor, selection, colors }`), `background` (any CSS colour; the
  text colour follows for contrast), `cursor` (`"bar"` default, `"block"`, `"underline"`), `font`, `height` (default
  `22rem`), `blink` (default `true`). `scheme` and `background` accept a signal and restyle live.

## Props

`commands`, `prompt` (default `"$ "`, accepts a signal), `readonly`, `welcome` (a line or a list, printed first), `persist`,
`scheme`, `background`, `cursor`, `font`, `maxLines`, `height`, `label` (accessible name of the output), `blink`,
`builtins`, `fallback(line, io)`, `labels` (`command`, `historySearch`, `notFound(name)`), `class`, and `ref` (receives the
terminal API).

The **terminal API** (`ref`): `exec(line)`, `print(text, opts)`, `clear()`, `register(name, command)` (returns a remover),
`history()`, `focus()` and `cancel()` (as Ctrl+C).

## Example

```tsx
import { Terminal, ansi } from "march/ui";

function Console(props: { users: { name: string; role: string }[] }) {
  return <Terminal
    prompt="app$ " welcome="[info] type help" persist="demo" height="18rem"
    commands={{
      echo: (a, io) => io.print(a.rest.join(" ")),
      deploy: {
        desc: "Deploy to an environment",
        args: [{ name: "env", required: true, choices: ["staging", "prod"] }],
        options: { force: { alias: "f", desc: "Skip the confirmation" } },
        run: async (a, io) => {
          const bar = io.progress(`Uploading to ${a.args.env}`);
          for (let i = 1; i <= 10; i++) {
            if (io.signal.aborted) return; // Ctrl+C
            await new Promise((r) => setTimeout(r, 100));
            bar.set(i / 10);
          }
          bar.done();
          io.success(`Live on ${ansi.bold(String(a.args.env))}`);
        },
      },
      users: { desc: "List users", run: (_a, io) => io.table(props.users) },
    }}
    ref={(term) => term.exec("help")} />;
}
```

## Accessibility and keyboard

The output has `role="log"` with `aria-live="polite"` and an accessible name (`label`), so new lines are announced. The input
is a real text field named by `labels.command`; the prompt and the drawn cursor are hidden from assistive technology. The
terminal is always left-to-right (`dir="ltr"`). Everything is keyboard-only by design; clicking the terminal focuses the
input unless text is selected.

## Common mistakes

- Expecting `commands` to be reactive: it is read once. Add or remove later with `term.register(name, cmd)` (returns a
  remover) or `defineTerminalCommands`.
- Printing HTML strings and expecting markup: use ANSI codes (`ansi.green(...)`) or pass a node.
- Writing a long handler that never checks `io.signal`: Ctrl+C cannot stop it.
- Expecting your own language for the built-ins by editing them: the built-in command descriptions are English source text
  shown in the page language (Turkish entries exist). Register your own `help` / `clear` only to change what they say.
- Using `persist` with a shared name in two terminals: they share one history.
