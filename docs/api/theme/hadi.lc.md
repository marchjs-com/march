`hadi` is March's default theme: the look of the HADİ Sosyal brand. Light mode is a pale blue-grey page (`#F2F6F9`) with white cards and navy ink (`#17344F`) text; dark mode is a deep navy night. The accent is HADİ orange, and the other three brand colours (blue, green, purple) are available as `brand-*` tokens and as the first categorical colours.

## When to use

Use it when you have no reason to pick another: it is what an app gets before anyone calls `setColorTheme`. It is also the base to start from when you want a brand theme with HADİ's structure (spread it and change the colours).

## How it works

`hadi` is a `ThemeDef` (id `"hadi"`, name "HADİ") made with `defineTheme`: a frozen description of colours, fonts and a base radius, not CSS yet. It reaches the page in one of two ways. The built-in themes are compiled to stylesheets at build time, so in an app you switch by id: `setColorTheme("hadi")` from `march/ui` loads that stylesheet and sets `data-m-theme="hadi"` on `<html>` (the choice is remembered). In a build tool or a theme editor, `themeCss(hadi)` returns the same CSS as a string. Everything else (hover tints, borders, soft backgrounds) is derived from these colours with `color-mix()`, which is why changing the theme restyles every component with no code change.

It has a light and a dark colour set; the dark one applies when the system prefers dark or `data-theme="dark"` is set.

What it looks like:

- Font Figtree, headings Bricolage Grotesque (weight 700), base radius 12 px.
- Primary is orange (`#F2801F`) in both modes: `--m-primary` is the pure colour for fills, lines and icons, and `--m-primary-text` is the shade of it that reads as text (AA 4.5:1). Info is blue, special is purple, success is green, warn is gold.
- Seven `brand-*` colours (orange, blue, green, purple, gold, pink, navy) with soft tints; the dark mode brightens purple to `#C95BB5`.
- `multicolor: true`: progress bars, spinners, skeletons and the OTP boxes use the first four categorical colours (orange, blue, green, purple) instead of one accent.
- No `style`: ordinary soft panels, the built-in shadows, normal density.

## Example

```tsx
import { hadi, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("hadi");

// At build time: write its CSS to a file your page links.
export const css = themeCss(hadi);

// Start from it: same structure, your own accent and a new id.
export const brand = defineTheme({
  ...hadi,
  id: "brand", name: "Brand",
  light: { ...hadi.light, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" },
});

export const Settings = () => <ThemePicker />;
```

## Common mistakes

- Passing the theme object where an id is expected: `setColorTheme` takes the string `"hadi"`, not `hadi`.
- Changing a field of the exported object (`hadi.radius = 8`): it is frozen. Spread it into a new `defineTheme({ ...hadi, id: "mine" })`; reusing the same id would collide with the built-in one.
- Assuming the fonts are installed: the stack ends in `system-ui` and friends, so a missing font file means the system font, not broken text.
