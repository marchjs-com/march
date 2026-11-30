`paper` is editorial: a warm paper page, serif headings, small 2 px corners and framed panels with no shadows, like a printed page. Dark mode is a dim sepia.

## When to use

Blogs, magazines, documentation, knowledge bases, anything people read for a long time. Pair it with Markdown or long-form content components.

## How it works

`paper` is a `ThemeDef` (id `"paper"`, name "Paper") made with `defineTheme`: a frozen description of colours, fonts and a base radius, not CSS yet. It reaches the page in one of two ways. The built-in themes are compiled to stylesheets at build time, so in an app you switch by id: `setColorTheme("paper")` from `march/ui` loads that stylesheet and sets `data-m-theme="paper"` on `<html>` (the choice is remembered). In a build tool or a theme editor, `themeCss(paper)` returns the same CSS as a string. Everything else (hover tints, borders, soft backgrounds) is derived from these colours with `color-mix()`, which is why changing the theme restyles every component with no code change.

It has a light and a dark colour set; the dark one applies when the system prefers dark or `data-theme="dark"` is set.

What it looks like:

- Its `style`: `surface: "outlined"` (panels get the strong border colour, no shadow), `shadow: "none"`, `tracking: -0.005`.
- Body Inter; headings a serif stack (Iowan Old Style, Palatino, Georgia), weight 600.
- Light: page `#F6F1E7`, cards `#FBF8F1`, brick-red accent `#8C2F1B`, black-ink button. Dark: sepia page `#171512`, accent `#E08A6F`.

## Example

```tsx
import { paper, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("paper");

// At build time: write its CSS to a file your page links.
export const css = themeCss(paper);

// Start from it: same structure, your own accent and a new id.
export const brand = defineTheme({
  ...paper,
  id: "brand", name: "Brand",
  light: { ...paper.light, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" },
});

export const Settings = () => <ThemePicker />;
```

## Common mistakes

- Passing the theme object where an id is expected: `setColorTheme` takes the string `"paper"`, not `paper`.
- Changing a field of the exported object (`paper.radius = 8`): it is frozen. Spread it into a new `defineTheme({ ...paper, id: "mine" })`; reusing the same id would collide with the built-in one.
- Assuming the fonts are installed: the stack ends in `system-ui` and friends, so a missing font file means the system font, not broken text.
