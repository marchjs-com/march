`minimal` is black and white and nothing else: Inter type, hairline borders, small corners, and an accent that is simply the text colour. Colour appears only where it carries meaning (errors, success, charts).

## When to use

Tools, documentation and editors where the content is the interface, or when you plan to bring your own brand colour through `m:color` and do not want the theme to compete.

## How it works

`minimal` is a `ThemeDef` (id `"minimal"`, name "Minimal") made with `defineTheme`: a frozen description of colours, fonts and a base radius, not CSS yet. It reaches the page in one of two ways. The built-in themes are compiled to stylesheets at build time, so in an app you switch by id: `setColorTheme("minimal")` from `march/ui` loads that stylesheet and sets `data-m-theme="minimal"` on `<html>` (the choice is remembered). In a build tool or a theme editor, `themeCss(minimal)` returns the same CSS as a string. Everything else (hover tints, borders, soft backgrounds) is derived from these colours with `color-mix()`, which is why changing the theme restyles every component with no code change.

It has a light and a dark colour set; the dark one applies when the system prefers dark or `data-theme="dark"` is set.

What it looks like:

- Font Inter (headings weight 650), radius 8 px.
- Light: `primary` and `solid` are `#111111`, so the primary button is black with white text. Dark: they are `#F2F2F2` with dark text (`onSolid`), and the logo glyph is dark (`onMark`).
- The categorical palette starts with greys and then adds blue, pink, amber, green, violet.

## Example

```tsx
import { minimal, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("minimal");

// At build time: write its CSS to a file your page links.
export const css = themeCss(minimal);

// Start from it: same structure, your own accent and a new id.
export const brand = defineTheme({
  ...minimal,
  id: "brand", name: "Brand",
  light: { ...minimal.light, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" },
});

export const Settings = () => <ThemePicker />;
```

## Common mistakes

- Passing the theme object where an id is expected: `setColorTheme` takes the string `"minimal"`, not `minimal`.
- Changing a field of the exported object (`minimal.radius = 8`): it is frozen. Spread it into a new `defineTheme({ ...minimal, id: "mine" })`; reusing the same id would collide with the built-in one.
- Assuming the fonts are installed: the stack ends in `system-ui` and friends, so a missing font file means the system font, not broken text.
