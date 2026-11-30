`fontStack(font)` gives you the CSS `font-family` value for a font: the string you put after `font-family:` so the
browser draws text in it. For a web font that is its quoted name plus a generic fallback (`"Inter", sans-serif`); for a
system font it is the ready-made stack of the family (`Georgia, "Times New Roman", serif`).

## When to use

- You picked a family (from FontPicker, `googleFonts()` or `SYSTEM_FONTS`) and need the CSS to apply it: a style
  attribute, a CSS variable, a theme setting.
- You wrote your own `FontFamily` object and want the same safe quoting March uses.
- With FontPicker you usually do not need it: the `onPick` callback already gives you `choice.stack`, which is this
  function's result.

## How it works

The function is pure. If the font has a `stack` string (every built-in system font does), that string is returned
unchanged. Otherwise it builds `"<family>", <generic>`: the family name is put in double quotes after removing any
`"` and `\` characters (so a strange name cannot break out of the quotes), and the generic family comes from the
category: `sans-serif` and `display` give `sans-serif`, `serif` gives `serif`, `handwriting` gives `cursive`,
`monospace` gives `monospace`. The fallback means text is still readable, in the right style, while a web font is
loading or if it fails.

It only produces text. It does not load the font: a web font draws in its own type only after its stylesheet is on the
page (see `loadFont()`).

## Parameters

- `font` - an object with `family` and `category`, and optionally `stack`. A full `FontFamily` fits, so does
  `{ family: "Inter", category: "sans-serif" }`.

## Returns

A string for the `font-family` CSS property.

## Example

```tsx
import { fontStack, loadFont } from "march/ui";

export function Headline() {
  let $ready = false;
  const font = { family: "Playfair Display", category: "serif" } as const;
  loadFont(font.family, { weights: [700] }).then((ok) => ($ready = ok));

  return (
    // "Playfair Display", serif - and plain serif until the font has arrived
    <h1 style={{ fontFamily: $ready ? fontStack(font) : "serif", fontWeight: 700 }}>Hello</h1>
  );
}
```

## Common mistakes

- Using the bare family name in CSS: names with spaces need quotes and you lose the fallback. Use `fontStack()`.
- Expecting it to make a font available: it never loads anything.
