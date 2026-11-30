`graphite` is a neutral grey theme for desktop-style apps: the system font, small 5 px corners, compact spacing and thin icons, so a lot of information fits on screen. It has a light and a dark mode.

## When to use

Settings windows, file managers, editors, Electron or Tauri shells: anything that should feel like part of the operating system rather than a website.

## How it works

`graphite` is a `ThemeDef` (id `"graphite"`, name "Graphite") made with `defineTheme`: a frozen description of colours, fonts and a base radius, not CSS yet. It reaches the page in one of two ways. The built-in themes are compiled to stylesheets at build time, so in an app you switch by id: `setColorTheme("graphite")` from `march/ui` loads that stylesheet and sets `data-m-theme="graphite"` on `<html>` (the choice is remembered). In a build tool or a theme editor, `themeCss(graphite)` returns the same CSS as a string. Everything else (hover tints, borders, soft backgrounds) is derived from these colours with `color-mix()`, which is why changing the theme restyles every component with no code change.

It has a light and a dark colour set; the dark one applies when the system prefers dark or `data-theme="dark"` is set.

What it looks like:

- Fonts: `"Segoe UI Variable Text", "Segoe UI", system-ui` for both body and headings (weight 600).
- Its `style`: `density: "compact"` (spacing and control heights multiplied by 0.875: controls about 31.5 px), `iconStroke: 1.5`, `tracking: 0` (no letter-spacing change).
- Primary blue `#0A5FB4` in light, `#6CC8FA` in dark; the status colours are Fluent-style (red `#C42B1C`, green `#0F7B0F`).

## Example

```tsx
import { graphite, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("graphite");

// At build time: write its CSS to a file your page links.
export const css = themeCss(graphite);

// Start from it: same structure, your own accent and a new id.
export const brand = defineTheme({
  ...graphite,
  id: "brand", name: "Brand",
  light: { ...graphite.light, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" },
});

export const Settings = () => <ThemePicker />;
```

## Common mistakes

- Passing the theme object where an id is expected: `setColorTheme` takes the string `"graphite"`, not `graphite`.
- Changing a field of the exported object (`graphite.radius = 8`): it is frozen. Spread it into a new `defineTheme({ ...graphite, id: "mine" })`; reusing the same id would collide with the built-in one.
- Assuming the fonts are installed: the stack ends in `system-ui` and friends, so a missing font file means the system font, not broken text.
