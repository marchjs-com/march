`night` is the theme that is always night: a navy page and cool blue accents even when the person's system is set to light. Use it for a product whose identity is dark (a media player, a trading-style dashboard, a developer tool) and that should not follow the light / dark setting.

## When to use

A product that should always look dark. If you want a navy theme that also has a light mode, take `hadi` or `indigo`.

## How it works

`night` is a `ThemeDef` (id `"night"`, name "Night Blue") made with `defineTheme`: a frozen description of colours, fonts and a base radius, not CSS yet. It reaches the page in one of two ways. The built-in themes are compiled to stylesheets at build time, so in an app you switch by id: `setColorTheme("night")` from `march/ui` loads that stylesheet and sets `data-m-theme="night"` on `<html>` (the choice is remembered). In a build tool or a theme editor, `themeCss(night)` returns the same CSS as a string. Everything else (hover tints, borders, soft backgrounds) is derived from these colours with `color-mix()`, which is why changing the theme restyles every component with no code change.

What it looks like:

- `alwaysDark: true`: the generated CSS paints the dark colours in light mode too. The `light` block exists in the definition (a `ThemeDef` needs both) but its colours never reach the page.
- Its picker swatches come from the dark colours (the ones you actually see), not from the unused `light` block.
- Page `#0B1A2A`, cards `#13283D`, primary sky blue `#5CB8EC`, button fill `#1D6AAE`.
- Font Figtree, headings Bricolage Grotesque (700), radius 14 px.

## Example

```tsx
import { night, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("night");

// At build time: write its CSS to a file your page links.
export const css = themeCss(night);

// Start from it: same structure, your own accent and a new id.
const c = { ...night.dark, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" };
export const brand = defineTheme({ ...night, id: "brand", name: "Brand", light: c, dark: c });

export const Settings = () => <ThemePicker />;
```

## Common mistakes

- Passing the theme object where an id is expected: `setColorTheme` takes the string `"night"`, not `night`.
- Changing a field of the exported object (`night.radius = 8`): it is frozen. Spread it into a new `defineTheme({ ...night, id: "mine" })`; reusing the same id would collide with the built-in one.
- Expecting a light mode: `night` is `alwaysDark`, so its `light` colours are not used and `ThemeToggle` cannot make it light.
- Assuming the fonts are installed: the stack ends in `system-ui` and friends, so a missing font file means the system font, not broken text.
