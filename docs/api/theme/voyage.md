`voyage` is a flat, colourful dark theme: navy surfaces with no shadows, and many vivid accents (cyan, coral, yellow, green, violet). It is built for data and navigation-heavy screens.

## When to use

Dashboards, maps, travel, analytics: where many categories need distinguishable colours. Because everything is flat, hierarchy comes from colour and spacing, not depth.

## How it works

`voyage` is a `ThemeDef` (id `"voyage"`, name "Voyage") made with `defineTheme`: a frozen description of colours, fonts and a base radius, not CSS yet. It reaches the page in one of two ways. The built-in themes are compiled to stylesheets at build time, so in an app you switch by id: `setColorTheme("voyage")` from `march/ui` loads that stylesheet and sets `data-m-theme="voyage"` on `<html>` (the choice is remembered). In a build tool or a theme editor, `themeCss(voyage)` returns the same CSS as a string. Everything else (hover tints, borders, soft backgrounds) is derived from these colours with `color-mix()`, which is why changing the theme restyles every component with no code change.

What it looks like:

- Its `style`: `surface: "flat"` (a hairline, no shadow) and `shadow: "none"` (the large shadow steps become a 1 px border line).
- `multicolor: true`: progress, spinners and skeletons use the first four categorical colours (cyan, coral, yellow, green).
- Primary and button fill cyan `#4CC9F0` (dark text, picked automatically), special coral `#FF6B6B`.
- Heading Bricolage Grotesque 700, radius 14 px.

## Example

```tsx
import { voyage, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("voyage");

// At build time: write its CSS to a file your page links.
export const css = themeCss(voyage);

// Start from it: same structure, your own accent and a new id.
const c = { ...voyage.dark, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" };
export const brand = defineTheme({ ...voyage, id: "brand", name: "Brand", light: c, dark: c });

export const Settings = () => <ThemePicker />;
```

## Common mistakes

- Passing the theme object where an id is expected: `setColorTheme` takes the string `"voyage"`, not `voyage`.
- Changing a field of the exported object (`voyage.radius = 8`): it is frozen. Spread it into a new `defineTheme({ ...voyage, id: "mine" })`; reusing the same id would collide with the built-in one.
- Expecting a light mode: `voyage` is `alwaysDark`, so its `light` colours are not used and `ThemeToggle` cannot make it light.
- Assuming the fonts are installed: the stack ends in `system-ui` and friends, so a missing font file means the system font, not broken text.
