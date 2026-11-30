`accent` is the app's current accent colour as a signal: the one colour that every component without a `color` of its own
(primary buttons, focus rings, links, the active navigation item, fills) takes. Its value is a colour token such as
`"brand-green"` or `"primary"`; `"primary"` means "the theme's own colour, no override". Read it to show the current
choice (a check mark in a menu), and change it with `setAccent()`, never with `accent.set()`.

## When to use

- Show which accent is active in your own settings screen: `accent() === "brand-blue"` inside an effect or a JSX accessor.
- Let people pick one: use **AccentPicker** (a ready menu of swatches); it reads and writes this signal for you.
- Change the accent from code (an "Orange" button, a preset): call `setAccent(token)`.
- Change the whole look (surfaces, fonts, light / dark): that is the theme, not the accent. Use `setColorTheme()` or `setTheme()`.

## How it works

`accent` is a normal March signal, so reading it inside JSX or an effect subscribes to changes. It is created when the
module loads and starts from the choice remembered in `localStorage` under `m.accent` (`"primary"` when nothing is
stored). If a non-default colour was remembered, it is applied to `<html>` at once, before the first paint, so there is
no flash of the old colour.

The signal only holds the choice. `setAccent()` is what writes it, saves it and sets `data-m-accent` on `<html>`;
`accent.css` then remaps the theme's whole primary colour family to that token, so every component updates through CSS
variables without re-rendering.

## Example

```tsx
import { Button, accent, setAccent } from "march/ui";

// A custom accent control: the pressed button is the active accent
function OrangeOrGreen() {
  return (
    <div>
      <Button pressed={() => accent() === "brand-orange"} on:click={() => setAccent("brand-orange")}>Orange</Button>
      <Button pressed={() => accent() === "brand-green"} on:click={() => setAccent("brand-green")}>Green</Button>
      <Button on:click={() => setAccent(null)}>Theme colour</Button>
    </div>
  );
}
```

## Common mistakes

- Calling `accent.set("brand-blue")` directly. The signal changes, but nothing is saved and `<html data-m-accent>` is not
  updated, so the page does not recolour. Always go through `setAccent()`.
- Expecting `accent()` to be `null` when nothing is chosen. It is `"primary"`.
- Setting `color` on a component and expecting the accent to override it. A component's own `color` wins; the accent only
  fills in where no colour was given.
