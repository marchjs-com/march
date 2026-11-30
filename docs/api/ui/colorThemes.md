`colorThemes()` returns the list of colour themes the app can offer, as an array of `ThemeInfo` objects (`id`, `name`,
optional `description`, `href`, `load`). The built-in themes are in it from the start; `registerThemes()` adds your own.
It is reactive, so a picker that calls it inside JSX updates when themes are registered later. `ThemePicker` is built on it.

## When to use

- You build your own theme chooser (a settings page, a command palette entry): loop over `colorThemes()`.
- You want the ready control: use `ThemePicker`.
- Check whether a theme exists: `colorThemes().some((t) => t.id === "night")`.
- You add a theme: `registerThemes([...])`, then it appears in this list.

## Returns

A read-only array of `ThemeInfo`:

- `id`: the identifier used with `setColorTheme(id)` and written into `data-m-theme`.
- `name`: the label to show.
- `description`: optional short text for a card.
- `href`: optional stylesheet URL, relative to the app root; default is `themes/<id>.css` (see `setThemeBase`).
- `load`: optional function for themes made at run time (a theme editor): it applies the theme itself instead of loading a
  stylesheet and returns `true` when ready.

## How it works

The list is stored in a signal, so calling `colorThemes()` in an effect or accessor subscribes you. The array is a
snapshot: `registerThemes` replaces entries with the same `id` and appends new ones, producing a new array. Do not mutate
what you receive.

## Example

```tsx
import { For } from "march";
import { Button, colorTheme, colorThemes, registerThemes, setColorTheme } from "march/ui";

// Add a custom theme once at start-up (its CSS file lives at themes/ocean.css)
registerThemes([{ id: "ocean", name: "Ocean", description: "Cool blues" }]);

export const ThemeGrid = () => (
  <div>
    <For each={colorThemes}>
      {($info) => (
        <Button pressed={() => colorTheme() === $info().id} on:click={() => setColorTheme($info().id)}>
          {$info().name}
        </Button>
      )}
    </For>
  </div>
);
```

## Common mistakes

- Reading it once outside JSX or an effect and expecting later `registerThemes` calls to show up.
- Registering a theme without making its CSS file available at `href`: choosing it then fails to load and logs a warning.
- Confusing it with `colorTheme()` (the active id) or `theme()` (light / dark).
