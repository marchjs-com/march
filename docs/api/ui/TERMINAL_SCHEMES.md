`TERMINAL_SCHEMES` holds the two **fixed colour schemes** of `Terminal`, `dark` and `light`. A fixed scheme does not follow
the page's theme: it has its own background, text colour, cursor, selection and the 16 colours of an ANSI terminal.

## When to use

- You choose a fixed look with `<Terminal scheme="dark" />` or `"light"`: the terminal reads this table for you, you do not
  need to import it.
- You want to **start from one** and change a few colours: spread it into your own scheme object
  (`{ ...TERMINAL_SCHEMES.dark, cursor: "#ff0" }`) and pass that as `scheme`.
- You want the colours elsewhere (a docs page showing the palette, a screenshot tool).
- If you want the terminal to follow the theme, do not use it: `scheme="auto"` (default) or `"surface"`.

## How it works

It is a frozen-shape object (`as const`) with two entries. Each entry has:

- `bg`: background; `fg`: default text colour;
- `cursor`: the cursor colour; `selection`: the selection background (with transparency);
- `colors`: 16 colours in ANSI order: black, red, green, yellow, blue, magenta, cyan, white, then their bright versions
  (grey, bright red ... bright white).

`Terminal` writes these as CSS variables on its root (`--m-term-bg`, `--m-term-fg`, `--m-term-cursor`, `--m-term-sel`,
`--m-term-c0` ... `--m-term-c15`). Output styled with ANSI codes (`ansi.red(...)`, `\x1b[32m`) picks its colour from `colors`,
and `[ok] [warn] [err] [info]` tags use palette colours 2, 3, 1 and 4. That is why the same command output looks right in
both schemes: colours are indexes, not fixed values.

A custom scheme has the same shape as an entry (every field is optional): `{ bg?, fg?, cursor?, selection?, colors? }`. Fields
you leave out fall back to the default look.

## Example

```tsx
import { Terminal, Button, TERMINAL_SCHEMES, ansi } from "march/ui";

// A dark terminal with a green cursor and a custom red.
const night = {
  ...TERMINAL_SCHEMES.dark,
  cursor: "#39d353",
  colors: TERMINAL_SCHEMES.dark.colors.map((c, i) => (i === 1 ? "#ff5370" : c)),
};

function Logs() {
  let $scheme: "dark" | "light" = "dark";
  return <div>
    <Button on:click={() => { $scheme = $scheme === "dark" ? "light" : "dark"; }}>Switch</Button>
    {/* a fixed scheme: here the signal flips between two of the table's entries */}
    <Terminal scheme={$scheme} welcome={ansi.green("hello")} />
    <Terminal scheme={night} welcome={ansi.red("custom red")} />
  </div>;
}
```

## Common mistakes

- Mutating the table or its `colors` array: they are shared by every terminal. Copy first (spread, `map`).
- Giving a `colors` array shorter than 16: the missing indexes have no colour. Provide all 16.
- Writing a scheme in a format the browser does not read: values are CSS colours (`#rrggbb`, `rgb()`, `color-mix()`).
