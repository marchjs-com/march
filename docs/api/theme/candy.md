`candy` is playful pastel: a blush-pink page, pink and violet gradient buttons with a soft glow, very round 22 px corners and thick icons. It has a light and a dark (plum) mode.

## When to use

Kids and family products, creative and social apps, onboarding, anything that should feel friendly and fun.

## How it works

`candy` is a `ThemeDef` (id `"candy"`, name "Candy") made with `defineTheme`: a frozen description of colours, fonts and a base radius, not CSS yet. It reaches the page in one of two ways. The built-in themes are compiled to stylesheets at build time, so in an app you switch by id: `setColorTheme("candy")` from `march/ui` loads that stylesheet and sets `data-m-theme="candy"` on `<html>` (the choice is remembered). In a build tool or a theme editor, `themeCss(candy)` returns the same CSS as a string. Everything else (hover tints, borders, soft backgrounds) is derived from these colours with `color-mix()`, which is why changing the theme restyles every component with no code change.

It has a light and a dark colour set; the dark one applies when the system prefers dark or `data-theme="dark"` is set.

What it looks like:

- Its `style`: `accent: "gradient"` (primary buttons fade from the solid colour toward the special colour, violet `#7C5CFF` in light), `glow: 0.25` (a soft coloured halo under filled buttons and a faint ring on panels), `tracking: -0.02`, `iconStroke: 2` (bolder line icons).
- `multicolor: true`: progress, spinners and skeletons use the first four categorical colours (pink, violet, sky, yellow).
- Heading weight 800, radius 22 px; light accent `#C92F90`.

## Example

```tsx
import { candy, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("candy");

// At build time: write its CSS to a file your page links.
export const css = themeCss(candy);

// Start from it: same structure, your own accent and a new id.
export const brand = defineTheme({
  ...candy,
  id: "brand", name: "Brand",
  light: { ...candy.light, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" },
});

export const Settings = () => <ThemePicker />;
```

## Common mistakes

- Passing the theme object where an id is expected: `setColorTheme` takes the string `"candy"`, not `candy`.
- Changing a field of the exported object (`candy.radius = 8`): it is frozen. Spread it into a new `defineTheme({ ...candy, id: "mine" })`; reusing the same id would collide with the built-in one.
- Assuming the fonts are installed: the stack ends in `system-ui` and friends, so a missing font file means the system font, not broken text.
