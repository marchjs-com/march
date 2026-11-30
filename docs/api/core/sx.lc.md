`sx(obj)` turns a small object of design-token shorthands into a string of CSS class names:
`sx({ p: 2, gap: 1, cols: 3 })` returns `"m-p-2 m-gap-1 m-cols-3"`. The classes already exist in March's stylesheet, so
you get spacing, grid, flex, text and visibility helpers without writing CSS and without inline styles (which a strict
Content-Security-Policy would block). In JSX you write the object in the `sx` prop and the compiler does this for you;
the function itself is for building class strings in code.

## When to use

- A quick layout adjustment in a template: `<div sx={{ p: 3, gap: 2, flex: "col" }}>`.
- Building a class string by hand: `el.className = sx({ w: "full", text: "center" })`.
- Checking a value at build time: unknown keys and out-of-range values throw an error with the list of valid ones.
- A component's own look, themes, anything beyond these scales: write a CSS class instead.
- Colours and sizes not in the token lists: a stylesheet with theme variables.

## How it works

`sx` reads each key of the object, looks it up in the `SX` scale table, checks the value and produces `m-<key>-<value>`:

- **Numeric scales** take whole numbers in a range: `p`, `px`, `py`, `pt`, `pb`, `m`, `mx`, `my`, `mt`, `mb`, `gap`
  (0 to 8), `cols`, `span` (1 to 12), `radius` (0 to 4), `shadow` (0 to 3). Spacing numbers map to the theme's
  `--m-space-N` tokens, not to pixels.
- **Word scales** take one of their words: `w` (`auto`, `full`, `sm`, `md`, `lg`, `xl`), `text`, `color`, `flex`, `grid`,
  `hide` (`sm`, `md`, `lg`), `display`. `true` means the first word (`flex: true` is `m-flex-row`).
- **A list** gives several classes for one key: `text: ["sm", "center"]` gives `m-text-sm m-text-center`.
- `false`, `null` and `undefined` are skipped, so `sx({ p: $tight && 1 })` works.
- An unknown key or a value out of range **throws** (`March: unknown sx key "px4"`). In JSX with a literal object the compiler
  checks this at build time and writes the final class names into the template, so the browser runs no code. These utility
  classes are marked `!important`, so they win over a component's own styles.

## Parameters

- `obj` (`Sx | Record<string, unknown> | null | undefined`): the token object. `null` / `undefined` give an empty string.

## Returns

`string`: space-separated class names.

## Example

```tsx
import { sx } from "march";

// in JSX the same object is a prop (the compiler resolves it)
function Card(props: { children?: unknown }) {
  return <section sx={{ p: 3, gap: 2, flex: "col", radius: 2, shadow: 1 }}>{props.children}</section>;
}

// in code: build a class string
sx({ p: 2, text: ["lg", "center"] });         // "m-p-2 m-text-lg m-text-center"
sx({ hide: "sm", display: false });            // "m-hide-sm"

// values outside the scale throw
// sx({ p: 9 });   // March: sx p=9 is out of range (0–8).
```

## Common mistakes

- Writing CSS units (`p: "8px"`): values are scale steps (`p: 2`), not lengths.
- Using it for dynamic arbitrary values (a colour from the server): only listed tokens exist; use a CSS variable on `style`.
- Expecting later `sx` to override earlier classes by order: each key is its own class; pass one key once.
- Passing a signal to the function: it expects the plain object. In JSX, `sx={obj}` handles signals for you (via `sxValue`).
