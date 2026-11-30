`contrastTheme` is the accessibility theme: pure black on pure white, borders that are clearly visible, saturated status colours and, in dark mode, a yellow accent on black. Its text and controls are chosen to clear WCAG's stricter contrast levels with room to spare.

## When to use

Offer it as an option next to your normal themes for people with low vision, or for outdoor and kiosk screens. The export is named `contrastTheme` because `contrast` is the colour-ratio function of this same module; the theme's id is `"contrast"`.

## How it works

`contrastTheme` is a `ThemeDef` (id `"contrast"`, name "High Contrast") made with `defineTheme`: a frozen description of colours, fonts and a base radius, not CSS yet. It reaches the page in one of two ways. The built-in themes are compiled to stylesheets at build time, so in an app you switch by id: `setColorTheme("contrast")` from `march/ui` loads that stylesheet and sets `data-m-theme="contrast"` on `<html>` (the choice is remembered). In a build tool or a theme editor, `themeCss(contrastTheme)` returns the same CSS as a string. Everything else (hover tints, borders, soft backgrounds) is derived from these colours with `color-mix()`, which is why changing the theme restyles every component with no code change.

It has a light and a dark colour set; the dark one applies when the system prefers dark or `data-theme="dark"` is set.

What it looks like:

- Font Figtree for body and headings (weight 800), radius 6 px.
- Light: text `#000000`, muted `#333333`, borders `#6B6B6B` (a visible line, not a hairline), primary and info `#0040C0`.
- Dark: black page, text `#FFFFFF`, borders `#8A8A8A`, primary and button fill yellow `#FFD400` with black text.
- Status colours: danger `#B00020`, success `#0A6B1F`, warn `#7A4100` in light.

## Example

```tsx
import { contrastTheme, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("contrast");

// At build time: write its CSS to a file your page links.
export const css = themeCss(contrastTheme);

// Start from it: same structure, your own accent and a new id.
export const brand = defineTheme({
  ...contrastTheme,
  id: "brand", name: "Brand",
  light: { ...contrastTheme.light, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" },
});

export const Settings = () => <ThemePicker />;
```

## Common mistakes

- Passing the theme object where an id is expected: `setColorTheme` takes the string `"contrast"`, not `contrastTheme`.
- Changing a field of the exported object (`contrastTheme.radius = 8`): it is frozen. Spread it into a new `defineTheme({ ...contrastTheme, id: "mine" })`; reusing the same id would collide with the built-in one.
- Assuming the fonts are installed: the stack ends in `system-ui` and friends, so a missing font file means the system font, not broken text.
