`ThemeSwatch` is a tiny colour sample of a colour theme: four small blocks painted in that theme's own colours. You see
it in front of each row of `ThemePicker`, so people recognise "Neon" or "Cream" by its colours before choosing it. It
is purely decorative.

## When to use

- A compact marker of a theme inside a list, a menu row, a table cell or a label: **ThemeSwatch**.
- A bigger picture that looks like a small page (ground, two surfaces, text and an accent bar): `ThemePreview`.
- The whole picker, with swatches already included: `ThemePicker`.
- A swatch of one *colour token* rather than a whole theme: use a `Badge` with `color`.

## How it works

It renders one `<span class="m-swatch">` holding four child spans (`m-swatch-a` … `m-swatch-d`). The root carries
`data-m-theme="<id>"`; the theme CSS scopes its colour variables to that attribute as well as to `<html>`, so the four
blocks take the colours of **that** theme no matter which theme the page uses. Nothing is written inline: the colours
come from the stylesheet, which must be loaded (the picker loads a theme before showing it; for your own use call
`loadTheme(id)` first, or the swatch shows the page's colours).

`mode` forces the light or dark side: the root gets `data-theme="light"` / `"dark"`, otherwise it follows the page. The
element is `aria-hidden`, so a screen reader skips it; put the theme's name next to it as text.

## Props

- `id` — the theme id to draw (`"neon"`, `"cream"`, or one you registered). Required. Not reactive: pass a different
  `id` by re-rendering the swatch (for example inside a `<For>` row).
- `mode` — `"light"`, `"dark"`, or `null` / `undefined` (the default) to follow the page. Accepts a signal or a function.
- `class` — extra classes on the root (size and shape of the blocks are set by `.m-swatch`).

## Example

```tsx
import { ThemeSwatch, colorThemes, colorTheme, setColorTheme, loadTheme } from "march/ui";

export function ThemeLegend() {
  return <ul class="theme-legend">
    <For each={() => colorThemes()}>
      {(th) => {
        // make sure the stylesheet is in, otherwise the swatch would show the page's colours
        void loadTheme(th().id);
        return <li>
          <ThemeSwatch id={th().id} mode="dark" />
          <button on:click={() => setColorTheme(th().id)}>{th().name}</button>
          {() => (colorTheme() === th().id ? " (active)" : "")}
        </li>;
      }}
    </For>
  </ul>;
}
```

## Accessibility and keyboard

It is not focusable and is hidden from assistive technology. Never rely on it alone to name a theme: show the name as
text beside it.

## Common mistakes

- Expecting a swatch for a theme whose stylesheet was not loaded: it paints with the page's colours.
- Changing `id` and expecting the same element to update: `id` is read when the swatch is built.
- Using it as a button: it is not interactive; wrap it in one, or use `ThemePicker`.
