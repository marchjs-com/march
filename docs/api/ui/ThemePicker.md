`ThemePicker` is the complete "appearance" menu in one button: a palette icon that opens a panel where the visitor
chooses light, dark or system **and** one of the colour themes (HADİ, Cream, Night, Neon, …), each row with a live
swatch of the theme. Put it in a top bar or a settings page and the app's look is user-configurable with no other code.

## When to use

- You want light / dark **and** colour themes in one place: **ThemePicker**.
- Only a light / dark button: `ThemeToggle` (one icon button that cycles system, light, dark).
- A bigger theme gallery with preview cards in your own layout: build it with `themeList("cards")` and `ThemePreview`.
- Accent colour only: `AccentPicker`. A language list: `LocaleSelect`.

## How it works

`ThemePicker` runs once and returns a `Dropdown` (a button with a menu panel). The button shows the palette icon and the
label "Theme" (translatable with `t`); the panel holds two parts built from the same state as the rest of the app:

1. **themeModes()** — a segmented control with Light, Dark and System. It shows `theme()` and calls `theme.set(mode)`.
2. **themeList()** — an option list of `colorThemes()` (the built-ins plus anything added with `registerThemes`). The
   current one is `colorTheme()`; picking a row calls `setColorTheme(id)`. Each row is a `ThemeSwatch` drawn by the theme
   itself, with the name and description translated through `t`.

Because both parts read the shared theme signals, two pickers on one page, a `ThemeToggle` and your own calls to
`setTheme` or `setColorTheme` always agree. The picker code lives in its own module: an app that only reads or sets the
theme does not download the menu, the segmented control and the option list.

## Props

- `label` — the button text and its accessible name (default "Theme"). A string or a function.
- `placement` — where the panel opens: `"bottom-end"` (default), `"bottom-start"`, `"top-start"` or `"top-end"`.
- `class` — extra classes on the button.

## Example

```tsx
import { ThemePicker, registerThemes } from "march/ui";

// add a brand theme to the same menu (its CSS is shipped with the app)
registerThemes([{ id: "acme", name: "Acme", description: "Blue and grey", href: "themes/acme.css" }]);

export function TopBar() {
  return <header class="topbar">
    <h1>Orders</h1>
    <ThemePicker label="Appearance" placement="bottom-end" />
  </header>;
}
```

## Accessibility and keyboard

The button opens a popup panel (a dialog named by the button's label): Enter or Space opens it, Escape closes it and returns focus to the button. The
light / dark / system control is a labelled group ("Appearance") of toggle buttons, and the theme list is a labelled
list ("Theme") whose rows are selectable options. Swatches are decorative (`aria-hidden`); the names carry the meaning.
Colour is never the only cue: the selected theme also has a check mark.

## Common mistakes

- Expecting a theme to apply that has no stylesheet: choosing it logs a warning and nothing changes. Make sure
  `registerThemes` entries point at real files.
- Putting it inside a small clipped container: the panel is positioned from the button; choose `placement` away from the
  edge it would be cut by.
- Building a second source of truth (your own signal for the mode): use `theme()` and `colorTheme()`.
