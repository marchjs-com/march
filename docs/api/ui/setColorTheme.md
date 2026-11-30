`setColorTheme(id)` switches the app to another colour theme: a complete look (surfaces, text, accent, corners, fonts)
such as `hadi`, `cream`, `night`, `neon` or `paper`. The choice is remembered, so the visitor finds the same theme on the
next visit. It is the function behind `ThemePicker`; call it yourself for your own switcher, a "reset to default" link
or a theme chosen from a user profile.

## When to use

- Switch the look of the whole app from your own code: **setColorTheme**.
- Offer a ready menu: `<ThemePicker />`.
- Light / dark / system mode, which works inside any theme: `setTheme`.
- Change only the highlight colour: `setAccent`.
- Make a new theme available to pick: `registerThemes`, then `setColorTheme` to select it.

## How it works

The active id lives in a signal read with `colorTheme()` (reactive: a label that shows the theme name updates). A call:

1. if the id differs from the current one, calls `restyleAhead()` so an installed theme wave can prepare;
2. sets the signal, so controls show the new choice immediately;
3. stores the id as a plain string in `localStorage` under `m.colorTheme` (ignored where storage is blocked);
4. applies it: for the default theme (`hadi`) it removes `data-m-theme` from `<html>`; for any other it **first loads the
   stylesheet** (`themes/<id>.css`, or the `href` / `load` of its registered entry) and sets `data-m-theme="<id>"` only
   when the file is in, so the page never shows a half-themed flash. If a newer call has happened in the meantime, the
   older one is dropped.

The stylesheet is loaded once per id and stays in the page. Nothing checks that the id is known: an unknown id is stored
and tried, and when its file cannot be loaded a `March: theme "…" could not be loaded` warning is printed and the look is
unchanged. When the module loads, the remembered theme is applied by the same path.

## Parameters

- `id` — the theme id: a built-in (`hadi`, `cream`, `night`, `neon`, `indigo`, `minimal`, `contrast`, `aurora`,
  `noir-gold`, `ember`, `voyage`, `graphite`, `paper`, `mint`, `candy`, `studio`) or one you registered.

## Returns

The id you passed (a string).

## Example

```tsx
import { setColorTheme, colorTheme, colorThemes } from "march/ui";

export function ThemeLinks() {
  return <nav aria-label="Themes">
    <For each={() => colorThemes()}>
      {(th) => <Button
        variant="ghost"
        pressed={() => colorTheme() === th().id}
        on:click={() => setColorTheme(th().id)}>
        {th().name}
      </Button>}
    </For>
    <Button variant="link" on:click={() => setColorTheme("hadi")}>Reset to default</Button>
  </nav>;
}
```

## Common mistakes

- Reading the attribute (`document.documentElement.dataset.mTheme`) right after the call: it is set only after the
  stylesheet has loaded. Read `colorTheme()` for the choice.
- Passing an unknown id and expecting an error: nothing throws; you get a console warning.
- Using it for dark mode: that is `setTheme("dark")`; a colour theme can have both a light and a dark side.
- Hosting the theme files somewhere other than `themes/` (a CDN): tell March with `setThemeBase`.
