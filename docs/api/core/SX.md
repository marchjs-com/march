`SX` is the **table of scales** behind `sx`: for each key you may write in `sx={{ … }}` it lists the allowed values, either a
number range (`p: [0, 8]`) or the words (`flex: ["row", "col", "wrap", "center", "between", "end", "grow"]`). The `sx`
function and the compiler read it to validate your object, and tools read it to offer the values (the playground's `sx`
group builds its pickers from it). In app code you rarely use it directly.

## When to use

- Building a tool that lists the options (a property panel, an autocomplete, a linter for `sx` objects).
- Checking whether a key exists before passing it to `sx`: `key in SX`.
- Writing a value in a template: you do not need `SX`; write `sx={{ p: 2 }}`.
- To see what a class means, read the CSS; `SX` only lists names.

## How it works

`SX` is a constant object (`as const`), so TypeScript knows every key and value; the `Sx` type used by `sx` and by the JSX
`sx` prop is derived from it. Each entry is an array. When the array has **two numbers**, it is an inclusive range of whole numbers
(`[0, 8]`); otherwise it is the list of allowed words, and `true` selects the first word. The keys are:

- spacing: `p`, `px`, `py`, `pt`, `pb`, `m`, `mx`, `my`, `mt`, `mb`, `gap` (0 to 8)
- layout: `cols`, `span` (1 to 12), `flex`, `grid`, `display`, `hide` (`sm`, `md`, `lg`: hidden at or below that width)
- shape: `radius` (0 to 4), `shadow` (0 to 3), `w` (`auto`, `full`, `sm`, `md`, `lg`, `xl`)
- text: `text` (sizes `xs` to `2xl`, alignment `left` / `center` / `right`, `mono`, `bold`) and `color` (`muted`, the theme's
  colour tokens and brand and category colours)

A value that is not in the list makes `sx` throw. Adding a key here is not enough on its own: the matching
`m-<key>-<value>` classes must exist in March's stylesheet.

## Example

```tsx
import { SX, sx } from "march";

// list every allowed word for `flex`
const flexWords = SX.flex;                 // ["row", "col", "wrap", "center", "between", "end", "grow"]

// offer a number scale as options
const [lo, hi] = SX.gap as readonly [number, number];
const gapOptions = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);   // [0, 1, …, 8]

// a tiny validator for a settings panel
function isValid(key: string, value: unknown): boolean {
  try { sx({ [key]: value }); return true; } catch { return false; }
}
isValid("gap", 3);   // true
isValid("gap", 99);  // false
```

## Common mistakes

- Treating the numbers as pixels: they are steps of the theme's spacing scale.
- Mutating the table to add values at runtime: it is a constant; new utility classes need CSS too.
- Telling number scales from word scales by `typeof` of the whole array: look at the first item (`typeof SX.p[0] === "number"`).
