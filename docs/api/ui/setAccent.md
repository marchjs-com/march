`setAccent(token)` recolours the whole app with one choice. The accent is the colour of everything that is "the main
thing" and has no colour of its own: primary buttons, focus rings, links, the active item of a navigation, selected
fills. Call it with a colour token such as `"brand-green"` and every such part changes at once, in light and dark, with
no component edited.

## When to use

- Let users pick a brand colour in settings, or tint a white-label app per customer: **setAccent**.
- Offer a ready-made menu for this: `<AccentPicker />` calls `setAccent` for you.
- Change the whole look (surfaces, corners, fonts, colours together): a colour theme, `setColorTheme`.
- Colour one component: its own `color` prop (`<Button color="success">`), which wins over the accent.

## How it works

The function validates the token against the known colour tokens (`primary`, `info`, `success`, `warn`, `danger`,
`brand-orange`, `brand-blue`, `brand-green`, `brand-purple`, `brand-pink`, `brand-gold`, `neutral`, `cat-1` … `cat-8` and
a few more). Anything else, `null` or `undefined` become `"primary"`, the theme's own accent. Then it:

1. sets the reactive `accent` signal (read with `accent()`; the picker uses it),
2. stores the choice in `localStorage` under `m.accent` (the key is removed for `"primary"`),
3. writes `<html data-m-accent="brand-green">` (the attribute is removed for `"primary"`), which `accent.css` maps onto the
   theme's primary colour family.

The change lands in one style pass with transitions switched off, so hundreds of coloured elements do not animate at
once, and it does **not** use the theme wave (that is for colour themes and light / dark). When `march/ui` loads, the
remembered choice is applied as soon as the module loads, so the page does not flash the default colour.

## Parameters

- `token` — a colour token, or `"primary"` / `null` / `undefined` to go back to the theme's own primary.

## Returns

The token that was applied (`"primary"` when the input was empty or unknown).

## Example

```tsx
import { setAccent } from "march/ui";
import type { ColorToken } from "march/theme";

const choices: { token: ColorToken; label: string }[] = [
  { token: "primary", label: "Default" },
  { token: "brand-green", label: "Green" },
  { token: "brand-purple", label: "Purple" },
];

export function AccentSettings() {
  return <div role="group" aria-label="Accent colour">
    <For each={() => choices}>
      {(c) => <Button on:click={() => setAccent(c().token)}>{c().label}</Button>}
    </For>
  </div>;
}
```

## Common mistakes

- Passing a hex colour (`"#2f9e44"`): it is not a token, so it silently becomes `"primary"`. To brand with an exact colour,
  make a theme with `themeCss()` and `registerThemes`.
- Expecting a component with an explicit `color` to follow the accent: it keeps its own colour.
- Setting `data-m-accent` on `<html>` yourself: it skips the stored choice and the `accent` signal; call `setAccent`.
- Calling it on the server: without a `document` it only updates the signal and storage.
