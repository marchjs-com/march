`themeCss(def, isDefault = false)` turns a `ThemeDef` into the CSS text that applies it: custom properties (`--m-bg`, `--m-primary`, `--m-font`, ...) for light and dark mode, scoped to `data-m-theme="<id>"`. It is how March's built-in themes become stylesheets and how your own theme reaches the page.

## When to use

- At build time, to write `forest.css` from your `defineTheme` result, then load it with `registerThemes([{ id, name, href }])` and `setColorTheme(id)` from `march/ui`, or a plain `<link>`.
- In a theme editor, to show a live preview: put the CSS in a `<style>` (mind your CSP) and set `data-m-theme` on the preview element.
- Not needed to *use* a built-in theme.

## How it works

The output starts with a comment (name and description), then three rules:

1. Light mode: `:root[data-m-theme="id"], [data-m-theme="id"]` with the fonts, radius, extra `tokens`, style tokens and the light colour variables. Because the selector also matches any element with the attribute, a theme works scoped inside a card (a preview on a different theme's page).
2. Dark by system: inside `@media (prefers-color-scheme: dark)`, unless `data-theme="light"` is set.
3. Dark by choice: when `data-theme="dark"` is set on the root or on the element.

With `isDefault = true` the rules also match `:root` without any `data-m-theme`, so the theme applies before anything sets the attribute: this is how `hadi` is the default. For an `alwaysDark` theme the light rule uses the dark colours.

Besides the colours you wrote it derives tokens: text tones (`--m-primary-text` and friends, shaded to 4.5:1 on their soft tint), `--m-on-*-fill`, the status fills, per-category `--m-cat-N-text`, brand colours, the theme's shadows and the style tokens. Tokens a theme leaves unset are reset to `initial`, so a nested theme does not inherit the outer one's glass or glow.

## Example

```ts
import { themeCss, aurora } from "march/theme";
import { writeFileSync } from "node:fs";

// A build script: one stylesheet per theme the app offers.
writeFileSync("public/themes/aurora.css", themeCss(aurora));

// The app's default theme also answers when no data-m-theme is set.
writeFileSync("public/themes/brand.css", themeCss(brandTheme, true));
```

## Common mistakes

- Calling it in the browser for every render: it is a build-time string builder; write the CSS once.
- Inlining the result in a `<style>` under a strict CSP: use a linked stylesheet (`style-src 'self'`), which is what `loadTheme` does.
- Two themes with `isDefault = true`: both would claim the bare root; only one should.
