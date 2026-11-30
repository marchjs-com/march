`studio` is the theme for IDE-like apps: navy panels with hairline frames, orange for the active tab and the drop mark, sky blue for focus, drag zones and splitters. It is compact (tight spacing, small controls) and it has a light and a dark mode; the dark mode is the navy one the theme is named for.

## When to use

Code editors, dashboards with many docked panels, tools built with `march/app-ui` (tab strips, splitters, drop zones), and any product that should look like a workbench. For a neutral grey desktop feel use `graphite`; for a navy theme that never turns light use `night`.

## How it works

`studio` is a `ThemeDef` (id `"studio"`, name "Studio") made with `defineTheme`: a frozen description of colours, fonts and a base radius, not CSS yet. It reaches the page in one of two ways. The built-in themes are compiled to stylesheets at build time, so in an app you switch by id: `setColorTheme("studio")` from `march/ui` loads that stylesheet and sets `data-m-theme="studio"` on `<html>` (the choice is remembered). In a build tool or a theme editor, `themeCss(studio)` returns the same CSS as a string. Everything else (hover tints, borders, soft backgrounds) is derived from these colours with `color-mix()`, which is why changing the theme restyles every component with no code change.

It has a light and a dark colour set; the dark one applies when the system prefers dark or `data-theme="dark"` is set. `studio` is also in `THEMES`, so a build that writes one stylesheet per built-in theme includes it, and `<ThemePicker />` lists it.

What it looks like:

- Fonts: Bricolage Grotesque for the body and for headings (weight 800); `font-mono` is a monospace stack that starts with `ui-monospace`, so code looks native.
- Radius 12 px; its `style` is `density: "compact"` and `tracking: 0`.
- Dark: page `#0A1929`, panels `#152D45`, raised parts `#1A3653`, hairlines `#244460`, orange `#FF9A45` for the primary, and the stage behind the app `#07131F`.
- Light: page `#F6F8FB`, white surfaces, dark blue text `#24384C`; the primary is a deeper orange `#B4560A` so text on white stays readable, while button fills use the brand orange.
- The brand ribbon gradient (orange, blue, green, purple) is used for the `mark` and the glow colours.

## Example

```tsx
import { studio, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("studio");

// At build time: write its CSS to a file your page links.
export const css = themeCss(studio);

// Start from it: same structure, your own accent and a new id.
export const brand = defineTheme({
  ...studio,
  id: "brand", name: "Brand",
  dark: { ...studio.dark, primary: "#5CD6A8", solid: "#0B6E4F", onSolid: "#FFFFFF" },
});

export const Settings = () => <ThemePicker />;
```

## Common mistakes

- Passing the theme object where an id is expected: `setColorTheme` takes the string `"studio"`, not `studio`.
- Changing a field of the exported object (`studio.radius = 8`): it is frozen. Spread it into a new `defineTheme({ ...studio, id: "mine" })`; reusing the same id would collide with the built-in one.
- Expecting the navy look in light mode: the light colour set is a pale one; the navy panels belong to the dark mode (use `night` for navy that never turns light).
- Assuming the fonts are installed: the stack ends in `system-ui` and friends, so a missing font file means the system font, not broken text.
