`neon` is a night-club theme: a deep violet-black page with hot magenta, electric violet and cyan accents. It is always dark and a little loud on purpose.

## When to use

Games, music, events, creative tools and landing pages that want energy. Avoid it for dense, text-heavy business screens: saturated accents tire the eye there.

## How it works

`neon` is a `ThemeDef` (id `"neon"`, name "Neon") made with `defineTheme`: a frozen description of colours, fonts and a base radius, not CSS yet. It reaches the page in one of two ways. The built-in themes are compiled to stylesheets at build time, so in an app you switch by id: `setColorTheme("neon")` from `march/ui` loads that stylesheet and sets `data-m-theme="neon"` on `<html>` (the choice is remembered). In a build tool or a theme editor, `themeCss(neon)` returns the same CSS as a string. Everything else (hover tints, borders, soft backgrounds) is derived from these colours with `color-mix()`, which is why changing the theme restyles every component with no code change.

What it looks like:

- `alwaysDark: true`; the `light` block is not used by the CSS.
- Page `#0B0A1A`, cards `#16142D`, primary `#F57AD6`, button fill `#C21E9C`; success is mint `#5CF2A6`, warn is yellow `#FFD84A`.
- Heading weight 800 (Bricolage Grotesque), body Figtree, radius 12 px.
- The sign-in backdrop glow colours are magenta, violet, cyan and yellow.

## Example

```tsx
import { neon, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("neon");

// At build time: write its CSS to a file your page links.
export const css = themeCss(neon);

// Start from it: same structure, your own accent and a new id.
const c = { ...neon.dark, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" };
export const brand = defineTheme({ ...neon, id: "brand", name: "Brand", light: c, dark: c });

export const Settings = () => <ThemePicker />;
```

## Common mistakes

- Passing the theme object where an id is expected: `setColorTheme` takes the string `"neon"`, not `neon`.
- Changing a field of the exported object (`neon.radius = 8`): it is frozen. Spread it into a new `defineTheme({ ...neon, id: "mine" })`; reusing the same id would collide with the built-in one.
- Expecting a light mode: `neon` is `alwaysDark`, so its `light` colours are not used and `ThemeToggle` cannot make it light.
- Assuming the fonts are installed: the stack ends in `system-ui` and friends, so a missing font file means the system font, not broken text.
