`ansi` is a small toolbox of **colour and style helpers for `Terminal` output**. Each helper wraps a string in an ANSI
escape sequence: `ansi.green("done")` returns `"\x1b[32mdone\x1b[39m"`, which the terminal draws in green. `ansi.strip(text)`
removes those codes again.

## When to use

- A command handler prints coloured or styled text: `io.print(ansi.red("failed") + " build")`.
- A table cell or a help line needs emphasis (`ansi.cyan(name)`, `ansi.dim(hint)`).
- You have text that came from a real tool with ANSI codes and want plain text: `ansi.strip(text)`.
- For a status line, `io.success / warn / error / info` or an `[ok]` tag at the start of the line is shorter.

## How it works

Every helper is `(s: string) => string` and **wraps** the text between an opening code and a matching closing code, so
helpers can be nested: `ansi.bold("a " + ansi.red("b") + " c")`. A closing code resets only that property (colours with
`39`, bold and dim with `22`, italic with `23`, underline with `24`), so the rest of the line keeps its style.

- Colours: `black`, `red`, `green`, `yellow`, `blue`, `magenta`, `cyan`, `white`, `gray` and the bright ones `brightRed`,
  `brightGreen`, `brightYellow`, `brightBlue`, `brightMagenta`, `brightCyan`. They are palette **indexes** (30 to 37 and 90 to 96), so
  the real colour comes from the terminal's scheme and changes with it.
- Styles: `bold`, `dim`, `italic`, `underline`.
- `strip(s)`: removes the colour and style codes (`ESC [ ... m`) and returns plain text. It does not touch other escape
  sequences.

The Terminal turns the codes into styled `<span>` elements with classes; it never parses HTML, so text in a string is
always shown as text. Background colours and a reset (`\x1b[0m`) are also understood if you write the codes yourself, but
there are no helpers for them.

## Parameters

Each helper takes one `string` (use `String(x)` for other values).

## Returns

A `string`: the wrapped text (for `strip`: the text without codes).

## Example

```tsx
import { Terminal, ansi } from "march/ui";

function Build() {
  return <Terminal
    commands={{
      build: async (_a, io) => {
        io.print(`${ansi.bold("build")} ${ansi.dim("started")}`);
        io.print(`${ansi.green("✔")} compiled ${ansi.cyan("42")} files`);
        io.print(ansi.yellow("warning:") + " " + ansi.underline("unused import"));
        // Length of the visible text, without the codes:
        io.print(String(ansi.strip(ansi.red("hello")).length));
      },
    }} />;
}
```

## Common mistakes

- Measuring text length with colour codes in it (`padEnd`, column widths): strip first with `ansi.strip` or pad before
  colouring.
- Expecting a helper to change the terminal's real colour: it picks palette index 1 (red), whose value depends on the
  scheme.
- Printing the coded string somewhere else (a normal `<p>`): the codes show as odd characters. Use `ansi.strip`.
- Forgetting that the helper is a function, not a template tag: `ansi.red` + text is wrong; call `ansi.red(text)`.
