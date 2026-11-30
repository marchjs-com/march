`indigo` is the crisp SaaS dashboard look: near-white page, tight Inter type and one confident indigo accent (`#4F46E5`). Dark mode is a neutral near-black with a lighter periwinkle accent.

## When to use

Admin panels, analytics and B2B tools that should look familiar and professional. For an even quieter black-and-white look use `minimal`.

## How it works

`indigo` is a `ThemeDef` (id `"indigo"`, name "Indigo") made with `defineTheme`: a frozen description of colours, fonts and a base radius, not CSS yet. It reaches the page in one of two ways. The built-in themes are compiled to stylesheets at build time, so in an app you switch by id: `setColorTheme("indigo")` from `march/ui` loads that stylesheet and sets `data-m-theme="indigo"` on `<html>` (the choice is remembered). In a build tool or a theme editor, `themeCss(indigo)` returns the same CSS as a string. Everything else (hover tints, borders, soft backgrounds) is derived from these colours with `color-mix()`, which is why changing the theme restyles every component with no code change.

It has a light and a dark colour set; the dark one applies when the system prefers dark or `data-theme="dark"` is set.

What it looks like:

- Font Inter for body and headings (weight 680), radius 8 px.
- Light: primary and button fill `#4F46E5`; dark: primary `#8F93FB`, button `#5B55EA`.
- Categorical colours lead with indigo, teal, amber, pink, sky: good for charts.
- No `style`, no `multicolor`.

## Example

```tsx
import { indigo, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("indigo");

// At build time: write its CSS to a file your page links.
export const css = themeCss(indigo);

// Start from it: same structure, your own accent and a new id.
export const brand = defineTheme({
  ...indigo,
  id: "brand", name: "Brand",
  light: { ...indigo.light, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" },
});

export const Settings = () => <ThemePicker />;
```

## Common mistakes

- Passing the theme object where an id is expected: `setColorTheme` takes the string `"indigo"`, not `indigo`.
- Changing a field of the exported object (`indigo.radius = 8`): it is frozen. Spread it into a new `defineTheme({ ...indigo, id: "mine" })`; reusing the same id would collide with the built-in one.
- Assuming the fonts are installed: the stack ends in `system-ui` and friends, so a missing font file means the system font, not broken text.
