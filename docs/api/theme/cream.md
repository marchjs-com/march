`cream` is `hadi` on warm paper: a cream page (`#F7F3EA`) with off-white cards and the same navy ink, so the product feels calmer and less clinical. In dark mode it becomes espresso brown instead of navy.

## When to use

Reading-heavy and content products (blogs, docs, recipes, journals) where a white page tires the eye, or any app that wants HADİ's friendliness with a warmer base.

## How it works

`cream` is a `ThemeDef` (id `"cream"`, name "Classic Cream") made with `defineTheme`: a frozen description of colours, fonts and a base radius, not CSS yet. It reaches the page in one of two ways. The built-in themes are compiled to stylesheets at build time, so in an app you switch by id: `setColorTheme("cream")` from `march/ui` loads that stylesheet and sets `data-m-theme="cream"` on `<html>` (the choice is remembered). In a build tool or a theme editor, `themeCss(cream)` returns the same CSS as a string. Everything else (hover tints, borders, soft backgrounds) is derived from these colours with `color-mix()`, which is why changing the theme restyles every component with no code change.

It has a light and a dark colour set; the dark one applies when the system prefers dark or `data-theme="dark"` is set.

What it looks like:

- Font Figtree, headings Bricolage Grotesque (700), radius 12 px.
- Light: `primary` (text, focus, links) is a burnt orange `#B5520A`, but the filled primary button (`solid`) is navy `#17344F` with white text. Dark: `primary` `#F59A4A`, button fill `#C2560A`.
- Status colours are deeper than `hadi`'s so they stay readable on cream (danger `#B92D2D`, success `#3B7D16`).
- No brand colours, no `multicolor`, no `style`.

## Example

```tsx
import { cream, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("cream");

// At build time: write its CSS to a file your page links.
export const css = themeCss(cream);

// Start from it: same structure, your own accent and a new id.
export const brand = defineTheme({
  ...cream,
  id: "brand", name: "Brand",
  light: { ...cream.light, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" },
});

export const Settings = () => <ThemePicker />;
```

## Common mistakes

- Passing the theme object where an id is expected: `setColorTheme` takes the string `"cream"`, not `cream`.
- Changing a field of the exported object (`cream.radius = 8`): it is frozen. Spread it into a new `defineTheme({ ...cream, id: "mine" })`; reusing the same id would collide with the built-in one.
- Assuming the fonts are installed: the stack ends in `system-ui` and friends, so a missing font file means the system font, not broken text.
