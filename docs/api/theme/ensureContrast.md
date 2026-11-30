`ensureContrast(fg, bg, min = 4.5)` returns a colour that reads on `bg`: `fg` itself when it already reaches the contrast `min`, otherwise `fg` moved step by step toward black or white until it does.

## When to use

- Deriving a text colour from a brand colour: a pale orange is a good fill but unreadable as text on white. `ensureContrast("#F2801F", "#FFFFFF")` gives the darker orange that passes. March uses this to build `--m-primary-text`, `--m-danger-text` and the like.
- Only measuring? Use `contrast`. Choosing white or black text on a fill? Use `onBrandFill`.

## How it works

If `contrast(fg, bg) >= min` it returns `fg` unchanged. Otherwise it picks the direction from the background: toward black when the background is light (luminance above 0.4), toward white when it is dark. It mixes `fg` with that target in steps of 5 % and returns the first mix that beats `min` by a small margin (`min + 0.02`); if none does, it returns pure black or white. The hue is kept as long as possible, so the result still looks like the same colour, only deeper or lighter. The result is an upper-case `#RRGGBB` string.

## Parameters and returns

- `fg` — the colour to adjust (hex).
- `bg` — the colour it must be readable on (hex).
- `min` — the ratio to reach (default 4.5, WCAG AA for body text; use 3 for large text and icons).
- Returns a hex string.

## Example

```ts
import { ensureContrast, contrast } from "march/theme";

const brand = "#F2801F";
const text = ensureContrast(brand, "#FFFFFF");   // a darker orange
contrast(text, "#FFFFFF") >= 4.5;                // true

// On a dark page the same call lightens instead of darkening.
const onDark = ensureContrast("#1D6AAE", "#0B1A2A"); // a lighter blue
```

## Common mistakes

- Passing a non-hex colour (`var(...)`, `rgb()`): it is not parsed.
- Using the result for fills: it is shifted away from the brand colour. Keep the pure colour for fills and icons and use the adjusted one only for text.
- Asking for a ratio the pair cannot reach: you get black or white back, which may not be what you want.
