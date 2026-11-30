`noirGold` is black and gold: an always-dark theme with thin outlined frames instead of shadows, a muted gold accent (`#D9B25F`) and serif headings. It reads as editorial and expensive.

## When to use

Luxury, fashion, finance, portfolios and premium product pages. Its tiny radius (4 px) and thin lines suit text and tables more than playful UIs.

## How it works

`noirGold` is a `ThemeDef` (id `"noir-gold"`, name "Noir Gold") made with `defineTheme`: a frozen description of colours, fonts and a base radius, not CSS yet. It reaches the page in one of two ways. The built-in themes are compiled to stylesheets at build time, so in an app you switch by id: `setColorTheme("noir-gold")` from `march/ui` loads that stylesheet and sets `data-m-theme="noir-gold"` on `<html>` (the choice is remembered). In a build tool or a theme editor, `themeCss(noirGold)` returns the same CSS as a string. Everything else (hover tints, borders, soft backgrounds) is derived from these colours with `color-mix()`, which is why changing the theme restyles every component with no code change.

What it looks like:

- Its `style`: `surface: "outlined"` (panels get the strong border colour and no shadow), `shadow: "none"` (the shadow steps are removed), `glow: 0.18` (a faint gold ring), `tracking: 0.01` (slightly wide headings), `iconStroke: 1.25` (thin line icons).
- Body Inter, headings a serif stack (Iowan Old Style, Palatino, Georgia), weight 600.
- Filled gold buttons take black or white text, whichever reads better on `#C9A24B`; the logo glyph is dark (`onMark`).

## Example

```tsx
import { noirGold, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("noir-gold");

// At build time: write its CSS to a file your page links.
export const css = themeCss(noirGold);

// Start from it: same structure, your own accent and a new id.
const c = { ...noirGold.dark, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" };
export const brand = defineTheme({ ...noirGold, id: "brand", name: "Brand", light: c, dark: c });

export const Settings = () => <ThemePicker />;
```

## Common mistakes

- Passing the theme object where an id is expected: `setColorTheme` takes the string `"noir-gold"`, not `noirGold`.
- Changing a field of the exported object (`noirGold.radius = 8`): it is frozen. Spread it into a new `defineTheme({ ...noirGold, id: "mine" })`; reusing the same id would collide with the built-in one.
- Expecting a light mode: `noirGold` is `alwaysDark`, so its `light` colours are not used and `ThemeToggle` cannot make it light.
- Assuming the fonts are installed: the stack ends in `system-ui` and friends, so a missing font file means the system font, not broken text.
