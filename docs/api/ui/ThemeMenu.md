`ThemeMenu` is the one "Appearance" button for a top bar. Pressed, it opens a panel with three sections: light / dark /
system, the colour theme (each with a live swatch or preview card) and the accent colour. Whatever a person picks is
applied to the whole page at once. It is the same content that `ThemePicker` and `AccentPicker` show on their own, put
behind one button, so a site does not need three controls.

## When to use

- A single place in the header or settings where people choose how the app looks: **ThemeMenu**.
- Only light / dark / system as an inline switch: **ThemePicker**'s mode control, or a Segmented you wire to `theme()`.
- Only the accent colour: **AccentPicker**.
- A theme editor that previews a theme **inside** the page without changing the page: **ThemeMenu** with `value` and
  `onChange` (below).

## How it works

`ThemeMenu` is a `Dropdown` whose button is an icon (a palette; your own with `icon`, or `icon={false}` for text only) with
the label "Appearance" (`label`). The panel's content is a separate module, loaded as soon as a menu is drawn, so a page
that only shows the button does not carry the panel's code until it is needed (it is normally ready by the first click).

- **Sections.** `modes` (light / dark / system), `themes` (the colour themes) and `accents` (which accent colours to
  offer, an array of colour tokens, or `false` to remove the section). `headings={false}` hides the "Theme" and "Accent"
  headings; rename them with `labels.theme` / `labels.accent`.
- **Theme view.** `view="list"` (default) shows rows with a swatch; `view="cards"` shows a grid of small preview pages,
  each drawn in its theme. `mode` fixes the light or dark look of those swatches and cards.
- **Button.** `current` makes the button show the theme in use (its swatch and name) instead of only the icon; `size` is
  `"md"` or `"sm"` for a slim toolbar; `placement` is where the panel opens (default `"bottom-end"`); `class` goes on the
  button and `panelClass` on the panel.
- **Page theme versus its own theme.** By default choices change the page's theme, mode and accent through the theme
  managers. With `value` and `onChange`, the menu manages a theme of its own: it shows `value`, calls `onChange(id)` on a
  pick (if there is one) and does **not** change the page theme. `value` alone is enough to make the menu's theme its
  own: it is shown, and a pick changes nothing until you pass `onChange` and update `value`. `page` adds a first entry "Page theme" whose value is `""` (the preview
  follows whatever the page uses). Use this to preview a theme inside a framed area that carries `m:theme`. In this
  mode only the theme list is separate: the light / dark / system and accent sections still change the page, so turn
  them off (`modes={false}`, `accents={false}`) when the page must stay untouched.

## Props

`label`, `icon`, `size`, `placement`, `class`, `panelClass`, `current`, `modes`, `themes`, `accents`, `headings`, `labels`,
`view`, `mode`, `value`, `onChange`, `page`; each is described above.

## Example

```tsx
import { ThemeMenu } from "march/ui";

// the whole look from one top-bar button; its trigger shows the current theme
const TopBar = () => <header class="top-bar">
  <h1>Acme</h1>
  <ThemeMenu current view="cards" accents={["primary", "brand-blue", "brand-green", "brand-pink"]} />
</header>;

// a theme previewer: the page is not changed, only the chosen id is reported
function ThemePreview() {
  let $id = "";
  return <div>
    <ThemeMenu value={$id} onChange={(id) => { $id = id; }} page modes={false} accents={false} label="Preview theme" />
    <div m:theme={$id || undefined} class="preview-frame">…the preview…</div>
  </div>;
}
```

## Accessibility and keyboard

The button has an accessible name (the label, even when only the icon shows) and opens a panel (a `Dropdown`). The mode switch is a
segmented control and the themes and accents are single-choice option lists, each with its own accessible name, so the
"Theme" and "Accent" headings are decorative (`aria-hidden`). Every option carries its name as text; the swatch is not
the only cue.

## Common mistakes

- Passing `value` without `onChange` and expecting a pick to stick: the menu has its own theme, so the page is not changed,
  but the shown theme only moves when you update `value` yourself.
- Expecting `value` to switch off the mode and accent sections too; they always act on the page.
- Wrapping it in your own button: it already is one; style it with `class`, `size` and `current`.
