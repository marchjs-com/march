`aurora` is the showpiece theme: always dark, with see-through glass panels floating over a softly lit navy page, a glowing periwinkle edge around cards and buttons, and gradient-filled primary buttons.

## When to use

Landing pages, media and AI products, anything meant to feel modern and a little magical. Glass relies on a lit backdrop, so it suits pages that keep the theme's background, not a plain flat one.

## How it works

`aurora` is a `ThemeDef` (id `"aurora"`, name "Aurora") made with `defineTheme`: a frozen description of colours, fonts and a base radius, not CSS yet. It reaches the page in one of two ways. The built-in themes are compiled to stylesheets at build time, so in an app you switch by id: `setColorTheme("aurora")` from `march/ui` loads that stylesheet and sets `data-m-theme="aurora"` on `<html>` (the choice is remembered). In a build tool or a theme editor, `themeCss(aurora)` returns the same CSS as a string. Everything else (hover tints, borders, soft backgrounds) is derived from these colours with `color-mix()`, which is why changing the theme restyles every component with no code change.

What it looks like:

- Its `style`: `surface: "glass"` (panels are the surface colour at about 58 % over a blurred, saturated backdrop, with a hairline in the text colour and a top highlight), `glow: 0.55` (a 1 px accent ring and soft halo on panels, plus a glow under filled buttons), `accent: "gradient"` (the primary fill runs from the solid colour toward the special colour), `tracking: -0.02` (tighter headings).
- The page itself gets three soft lights in the glow colours (periwinkle, violet, cyan) through `--m-bg-image`; that is what the glass panels blur.
- One palette used for both modes (`light` and `dark` are the same object), since `alwaysDark: true`.
- Font Figtree, headings Bricolage Grotesque (700), radius 16 px.

## Example

```tsx
import { aurora, defineTheme, themeCss } from "march/theme";
import { setColorTheme, ThemePicker } from "march/ui";

// In the app: switch to it by id (loads the stylesheet, sets data-m-theme on <html>).
export const useIt = () => setColorTheme("aurora");

// At build time: write its CSS to a file your page links.
export const css = themeCss(aurora);

// Start from it: same structure, your own accent and a new id.
const c = { ...aurora.dark, primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF" };
export const brand = defineTheme({ ...aurora, id: "brand", name: "Brand", light: c, dark: c });

export const Settings = () => <ThemePicker />;
```

## Common mistakes

- Passing the theme object where an id is expected: `setColorTheme` takes the string `"aurora"`, not `aurora`.
- Changing a field of the exported object (`aurora.radius = 8`): it is frozen. Spread it into a new `defineTheme({ ...aurora, id: "mine" })`; reusing the same id would collide with the built-in one.
- Expecting a light mode: `aurora` is `alwaysDark`, so its `light` colours are not used and `ThemeToggle` cannot make it light.
- Assuming the fonts are installed: the stack ends in `system-ui` and friends, so a missing font file means the system font, not broken text.
