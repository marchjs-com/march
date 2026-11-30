`registerThemes` adds colour themes to the list that `ThemePicker`, `ThemeMenu` and your own theme lists offer. A colour
theme is a named set of colours, corners and fonts (HADİ, Cream, Night, Neon, …) that a stylesheet applies under
`<html data-m-theme="id">`. March ships sixteen of them; this function is how an app, a brand or the theme editor adds
more.

## When to use

- Your brand has its own theme (made with `themeCss()` or the ThemeEditor and saved as a stylesheet): register it so the
  picker shows it next to the built-ins.
- A theme the user creates at run time: register an entry with `load` instead of `href`.
- Choosing which theme is active: that is `setColorTheme(id)`. Registering only makes a theme *available*.
- Light / dark / system is a different axis: `setTheme`.

## How it works

Each entry is a `ThemeInfo`: `id` (the value written to `data-m-theme` and stored as the choice), `name` (shown in the
picker; it is looked up with `t`, so a locale pack can translate it), optional `description`, and one of:

- `href` — the stylesheet URL, relative to the app's root. Without it March uses `themes/<id>.css` under the theme base
  (see `setThemeBase`).
- `load` — a function returning `true` / a promise of `true` when the theme is ready. Use it for themes made at run
  time: the function applies the theme itself instead of loading a file.

`registerThemes(list)` replaces entries that have the same `id` and appends the rest, so calling it again with an updated
entry is how you change one. The registry is a signal: a picker that is already on screen updates at once. Nothing is
loaded when you register; the stylesheet is fetched the first time that theme is chosen (`setColorTheme` waits for it,
then switches, so there is no flash of half-themed UI).

## Parameters

- `list` — `readonly ThemeInfo[]`. Built-in ids (`hadi`, `cream`, `night`, …) can be re-registered to change their
  name, description or `href`.

Returns nothing.

## Example

```tsx
import { registerThemes, ThemePicker } from "march/ui";

// a brand theme: its stylesheet is copied to /themes/acme.css by the build
registerThemes([
  { id: "acme", name: "Acme", description: "Blue and warm grey", href: "themes/acme.css" },
]);

export const Header = () => <header><ThemePicker /></header>;
```

## Common mistakes

- Registering a theme and never providing its stylesheet: choosing it logs `theme "acme" could not be loaded` and the
  look stays as it was.
- Using a path that is right on the home page but wrong on a nested route: `href` is resolved from the app's root, not
  from the current URL.
- Expecting registration to switch to the theme: it only makes it selectable.
- Re-registering on every render: harmless (same ids are replaced) but pointless; do it once at start-up.
- Registering late and expecting the visitor's remembered choice to be lost: it is not. A theme chosen earlier is applied
  as soon as `march/ui` loads; when your `registerThemes` call then gives it an `href` or `load()`, it is loaded again from
  there. Still register at start-up so the first paint is right.
