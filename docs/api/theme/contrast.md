`contrast(a, b)` returns the WCAG contrast ratio between two hex colours, a number from 1 (identical) to 21 (black on white). It is order-independent: `contrast(a, b) === contrast(b, a)`.

## When to use

- Checking that a text colour is readable on its background before you ship a theme: WCAG AA asks for at least 4.5 for normal text and 3 for large text and icons.
- Building a colour editor that warns when the person picks an unreadable pair (March's ThemeEditor does).
- To *fix* a failing colour rather than only measure it, use `ensureContrast`; to choose white or black text for a fill, use `onBrandFill`.

## How it works

Both colours are read as hex (`"#RRGGBB"`, or the 3-digit form `"#abc"`; the leading `#` is optional and anything after the first six digits, such as an alpha pair, is ignored), converted to WCAG relative luminance, and the ratio `(lighter + 0.05) / (darker + 0.05)` is returned. There is no CSS parsing: `rgb()`, `hsl()`, `color-mix()` and named colours are not understood and give meaningless numbers.

## Parameters and returns

- `a`, `b` — hex colour strings.
- Returns a number between 1 and 21.

## Example

```ts
import { contrast } from "march/theme";

contrast("#000000", "#FFFFFF"); // 21
contrast("#767676", "#FFFFFF"); // about 4.54: just passes AA for body text

function check(text: string, bg: string) {
  const ratio = contrast(text, bg);
  return ratio >= 7 ? "AAA" : ratio >= 4.5 ? "AA" : ratio >= 3 ? "AA large text only" : "fail";
}
```

## Common mistakes

- Passing a CSS function or variable (`"var(--m-text)"`, `"rgb(0 0 0)"`): only hex works. Read the computed value first.
- Judging a translucent colour: alpha is ignored, so mix it with the background yourself before measuring.
