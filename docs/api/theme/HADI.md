`HADI` is a read-only object with the official colours of the HADİ Sosyal brand. It is the single source the `hadi` and `studio` themes are built from, and you can use it to match your own parts to the brand.

## When to use

- Building a HADİ-branded theme or illustration that must use the exact brand values.
- Reading a brand colour in script (a chart series, a generated image). In styles, prefer the theme variables (`--m-brand-orange`, `m:color="brand-blue"`) because they follow the active theme and dark mode; `HADI` values are fixed hex strings.

## How it works

The object holds hex strings:

- the four brand colours with their HADİ names: `orange` `#F2801F` (Heyecan), `blue` `#1D9AD6` (Aktivite), `green` `#78BE3A` (Dostluk), `purple` `#A3338C` (İletişim);
- two more accents: `pink` `#D33C73` and `gold` `#D9A93A`, and `error` `#D24444`;
- the light neutrals: `ink`, `ink2`, `ink3` (navy text strong to soft), `mist` (page) and `line` (borders);
- the night set: `night`, `nightCard`, `nightLine`, `nightText`, `nightMuted`.

It is declared `as const`, so each value is a literal type. Brand colours are pure: as text they usually fail 4.5:1 on white, so shade them with `ensureContrast` before using them for text.

## Example

```ts
import { HADI, defineTheme, ensureContrast } from "march/theme";

// Orange text that is readable on white.
const orangeText = ensureContrast(HADI.orange, "#FFFFFF");

// The four-colour ribbon, in the official order.
const ribbon = `linear-gradient(135deg, ${HADI.orange}, ${HADI.blue}, ${HADI.green}, ${HADI.purple})`;
```

## Common mistakes

- Using `HADI.orange` for small text on white: contrast is below 4.5:1. Use `ensureContrast` or the theme's `--m-primary-text`.
- Mutating it: the object is read-only (and shared by the built-in themes).
- Confusing it with the `hadi` theme: `HADI` is the palette, `hadi` is the finished `ThemeDef`.
