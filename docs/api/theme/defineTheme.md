`defineTheme(def)` checks a theme definition and returns it frozen. A theme is plain data: fonts, a base radius, and two colour sets (`light` and `dark`). `defineTheme` is the single door every theme passes through, built-in or yours, so a mistake fails at definition time with a clear message instead of as a broken page.

## When to use

- You want your own brand colours: write a `ThemeDef`, wrap it in `defineTheme`, turn it into CSS with `themeCss`, and offer it with `registerThemes` / `setColorTheme` from `march/ui`.
- You want a variation of a built-in theme: `defineTheme({ ...hadi, id: "mine", radius: 8 })`.
- You do not need it to *use* a built-in theme: those are already defined; call `setColorTheme("aurora")`.

## How it works

It throws `March: theme id "…" must be kebab-case.` unless `id` matches `/^[a-z][a-z0-9-]*$/`, and throws if `light` or `dark` does not have exactly 8 `cat` colours and 4 `glow` colours. It then returns `Object.freeze({ ...def, swatches })`: a shallow-frozen copy, so assigning to a top-level field fails; the nested colour objects are not frozen. If you did not give `swatches` (the dots a theme picker shows), it uses `solid`, `primary` and the first three `cat` colours of the set the theme is seen in: `light`, or `dark` for an `alwaysDark` theme (whose light colours never reach the page).

The definition fields: `id` and `name`; `font` and `display` (font stacks; the system stack is appended as a fallback); `displayWeight` (default 700); `radius` (px; cards are about 1.4x, dialogs about 1.9x); `light` / `dark` (`ThemeColors`: `bg`, `surface`, `text`, `muted`, `border`, `primary`, `solid`, `onSolid`, status colours, `cat`, `glow`, `mark`, `stage`, optional `raised`, `special`, `brand`); `alwaysDark`; `multicolor`; `tokens` (extra `--m-<name>` variables); `style` (surface kind, glow, shadow, gradient accent, tracking, icon stroke, density, border width).

## Example

```ts
import { defineTheme, themeCss } from "march/theme";

const colors = {
  bg: "#F4F7F5", surface: "#FFFFFF", text: "#12261E", muted: "#52665D", border: "#D5E0DA",
  primary: "#0B6E4F", solid: "#0B6E4F", onSolid: "#FFFFFF",
  danger: "#C0392B", success: "#1E8449", warn: "#9A6200", info: "#1F6FB2",
  cat: ["#0B6E4F", "#1F6FB2", "#C98A00", "#B03A6F", "#6B52AE", "#138D90", "#52665D", "#C0592B"],
  mark: "#0B6E4F", stage: "#0A1712",
  glow: ["rgb(11 110 79 / .6)", "rgb(31 111 178 / .5)", "rgb(201 138 0 / .4)", "rgb(176 58 111 / .4)"],
};
export const forest = defineTheme({
  id: "forest", name: "Forest", font: "Figtree", display: "Figtree", radius: 10,
  light: colors,
  dark: { ...colors, bg: "#0C1713", surface: "#12211B", text: "#E4F1EA", muted: "#9DB5A9", border: "#244035", primary: "#4FD1A0", solid: "#2FA77D" },
});
export const css = themeCss(forest); // write this to forest.css at build time
```

## Common mistakes

- An id with capitals or spaces (`"My Theme"`), or 7 `cat` colours: it throws.
- Reusing a built-in id: your CSS and the built-in one then fight over the same `data-m-theme`.
- Keeping `muted` or `primary` too faint: they should reach 4.5:1 on `surface` (check with `contrast`).
