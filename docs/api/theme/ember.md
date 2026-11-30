`ember` is warm and friendly: charcoal-brown surfaces, an orange accent, big round corners (18 px), cards lifted by shadows and roomy spacing. Always dark.

## When to use

Consumer apps, community and food products, dashboards for non-technical people: places where a dark theme should feel cosy instead of technical.

## How it works

`ember` is a `ThemeDef` (id `"ember"`, name "Ember") made with `defineTheme`: a frozen description of colours, fonts and a base radius, not CSS yet. It reaches the page in one of two ways. The built-in themes are compiled to stylesheets at build time, so in an app you switch by id: `setColorTheme("ember")` from `march/ui` loads that stylesheet and sets `data-m-theme="ember"` on `<html>` (the choice is remembered). In a build tool or a theme editor, `themeCss(ember)` returns the same CSS as a string. Everything else (hover tints, borders, soft backgrounds) is derived from these colours with `color-mix()`, which is why changing the theme restyles every component with no code change.

What it looks like:

- Its `style`: `surface: "raised"` (panels are separated by a shadow instead of a border; a faint border only in dark) and `density: "comfortable"`: spacing and control heights are multiplied by 1.125 (controls about 40 px instead of 36).
- Primary `#FF8A3D`, button fill `#BF4E0E` (white text), special amber `#FFC857`.
- Heading weight 800, Figtree body, Bricolage Grotesque headings.

## Example

```tsx
import { ember, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("ember");

// At build time: write its CSS to a file your page links.
export const css = themeCss(ember);

// Start from it: same structure, your own accent and a new id.
const c = { ...ember.dark, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" };
export const brand = defineTheme({ ...ember, id: "brand", name: "Brand", light: c, dark: c });

export const Settings = () => <ThemePicker />;
```

## Common mistakes

- Passing the theme object where an id is expected: `setColorTheme` takes the string `"ember"`, not `ember`.
- Changing a field of the exported object (`ember.radius = 8`): it is frozen. Spread it into a new `defineTheme({ ...ember, id: "mine" })`; reusing the same id would collide with the built-in one.
- Expecting a light mode: `ember` is `alwaysDark`, so its `light` colours are not used and `ThemeToggle` cannot make it light.
- Assuming the fonts are installed: the stack ends in `system-ui` and friends, so a missing font file means the system font, not broken text.
