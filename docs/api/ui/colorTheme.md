`colorTheme()` tells you which **colour theme** is active right now, as its id: `"hadi"`, `"night"`, `"neon"`, or the id of
a theme you registered. It is a function you call, and because it reads a signal it is reactive: used inside JSX or an
effect it updates when the theme changes. It answers "which look", which is different from light / dark.

## When to use

- Show or mark the current theme (a tick next to the active card in a settings screen): `colorTheme() === t.id`.
- Change the theme: `setColorTheme(id)` (it persists and loads the stylesheet on demand).
- The theme list to offer: `colorThemes()`.
- Light, dark or system mode: that is `theme()` / `setTheme()`, a separate switch. A page has both: one colour theme and
  one mode.

## Returns

The active theme's id, a string. The default theme's id is the default of March (`"hadi"`) when nothing was chosen. The
choice is remembered in `localStorage` under `m.colorTheme` and applied again on the next visit.

## How it works

March keeps the current id in a signal. `setColorTheme(id)` stores it, then loads that theme's stylesheet if needed (a
`<link>` once, from `themes/<id>.css`, or the theme's own `load()` for themes created at run time) and only **after it
is loaded** sets `data-m-theme` on `<html>`, so there is no flash of a half-styled page. The default theme needs no
stylesheet; choosing it removes the attribute. `colorTheme()` reflects the *chosen* id immediately, a moment before the
stylesheet has finished loading.

## Example

```tsx
import { For } from "march";
import { Button, colorTheme, colorThemes, setColorTheme } from "march/ui";

export const ThemeChoices = () => (
  <div>
    <For each={colorThemes}>
      {($t) => (
        <Button pressed={() => colorTheme() === $t().id} on:click={() => setColorTheme($t().id)}>
          {$t().name}
        </Button>
      )}
    </For>
  </div>
);
```

## Common mistakes

- Reading it once into a variable (`const t = colorTheme()`) and expecting updates; call it inside JSX or an effect.
- Mixing it up with `theme()`, which returns `"system" | "light" | "dark"`.
- Passing an id nobody registered to `setColorTheme`: the stylesheet request fails and a warning is logged; the id is still stored.
