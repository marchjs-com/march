`THEMES` is the list of every built-in theme as `ThemeDef` objects, default first: `hadi`, `cream`, `night`, `neon`, `indigo`, `minimal`, `contrastTheme`, `aurora`, `noirGold`, `ember`, `voyage`, `graphite`, `paper`, `mint`, `candy` and `studio` (a compact navy theme for IDE-like apps, which is in this list but not exported by name from `march/theme`).

## When to use

- Build tools that must produce a stylesheet for every theme: `THEMES.map((t) => themeCss(t, t.id === DEFAULT_THEME))` is what March's own build does.
- Showing a gallery or a custom picker: each entry has `id`, `name`, `description` and `swatches` (the dots).
- In an app, the list a person can choose from at runtime is `colorThemes()` from `march/ui`, which also contains themes you registered; `<ThemePicker />` renders it.

## How it works

It is a plain read-only array, evaluated when `march/theme` loads; importing it brings every preset's definition into your bundle, so keep it out of the browser bundle of an app that only needs one theme (import the single preset, such as `aurora`, instead). The order is the order pickers show. Each entry was made with `defineTheme`, so it is frozen and valid.

## Example

```ts
import { THEMES, DEFAULT_THEME, themeCss } from "march/theme";
import { mkdirSync, writeFileSync } from "node:fs";

mkdirSync("public/themes", { recursive: true });
for (const t of THEMES) {
  // the default theme also answers on a bare <html>, with no data-m-theme
  writeFileSync(`public/themes/${t.id}.css`, themeCss(t, t.id === DEFAULT_THEME));
}
console.log(THEMES.map((t) => `${t.id}: ${t.name}`).join("\n"));
```

## Common mistakes

- Pushing onto the array to add a theme: it is typed as read-only. Define yours with `defineTheme` and offer it with `registerThemes` from `march/ui`.
- Importing `THEMES` in browser code to find one theme: use `colorThemes()` or import the one preset.
