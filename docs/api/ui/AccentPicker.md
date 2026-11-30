`AccentPicker` is a small menu button that lets people choose the app's accent colour: the colour that primary buttons,
focus rings, links and the active navigation item take. Open it and you get a grid of round colour swatches (the theme's
own colour first, then brand and semantic colours); picking one recolours the whole app at once and the choice is
remembered for the next visit.

## When to use

- A settings screen or top bar where people personalise the colour: **AccentPicker**, usually next to `ThemePicker`
  (which chooses the whole look) and `ThemeToggle` (light / dark).
- A fixed colour for your app: do not build a picker; call `setAccent("brand-blue")` once at start-up.
- A free colour of any value: the accent is limited to colour tokens; use a colour input from the forms components.
- A preview that must not change the page (a theme editor showing a sample): give the picker its own `value` and
  `onChange` (see below).

## How it works

By default the picker is connected to the page: it highlights `accent()` and, when a swatch is picked, calls
`setAccent(token)`, which saves the choice in `localStorage` (`m.accent`) and sets `data-m-accent` on `<html>`.

If you pass `onChange`, the picker switches to **own-value mode**: it shows your `value` (default `"primary"`), calls
`onChange(token)` and never touches the page's accent. Use this to preview an accent inside a scoped container that
carries its own `data-m-accent`. In that mode `theme` and `mode` set which theme (and light or dark) the "theme's own"
swatch is drawn with; by default it follows the page.

The menu is a `Dropdown` with a droplet icon and the label (default "Accent", translated). The swatches are an
`OptionList` of two columns.

## Props

- `label`: the button text. A string or accessor; default "Accent".
- `choices`: the colour tokens to offer, in order. Default `ACCENT_CHOICES`. Keep `"primary"` in the list so people can
  go back to the theme's colour.
- `class`: extra classes on the menu button.
- `placement`: where the panel opens: `"bottom-start"`, `"bottom-end"` (default), `"top-start"` or `"top-end"`.
- `value`: the shown colour in own-value mode (string or accessor; default `"primary"`). Ignored without `onChange`.
- `onChange`: called with the picked token; presence turns on own-value mode.
- `theme`: theme id for the "theme's own" swatch in own-value mode (default: the active colour theme).
- `mode`: `"light"`, `"dark"` or `null` for that swatch (default: the page's).

## Example

```tsx
import { AccentPicker, ThemePicker, ThemeToggle, accent } from "march/ui";

// Top bar: the page's own accent, saved automatically
export const TopBar = () => (
  <header>
    <ThemePicker />
    <ThemeToggle />
    <AccentPicker label="Colour" placement="bottom-start" />
  </header>
);

// A preview that keeps its own colour and leaves the page alone
let $preview = "brand-purple";
export const Preview = () => (
  <section data-m-accent={() => $preview}>
    <AccentPicker value={() => $preview} onChange={(c) => ($preview = c)} />
    <p>Page accent stays: {() => accent()}</p>
  </section>
);
```

## Accessibility and keyboard

The trigger is a real button that announces a popup (`aria-haspopup="dialog"`, `aria-expanded`); Enter or Space opens it and
Escape closes the panel. Inside, the swatches are an option list: arrow keys move, Enter picks. Every swatch has a text label
("Orange", "Blue"…), not only a colour.

## Common mistakes

- Passing `value` without `onChange` and expecting it to control the picker: `value` is only read in own-value mode.
- Leaving out `"primary"` from custom `choices`.
- Expecting a picker with its own `onChange` to recolour the page; it only calls your handler.
