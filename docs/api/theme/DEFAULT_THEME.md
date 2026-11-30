`DEFAULT_THEME` is the id of the theme March uses when nothing else was chosen: the string `"hadi"`.

## When to use

- A build step that needs to know which theme's stylesheet must also answer on a bare `<html>`: pass `t.id === DEFAULT_THEME` as the `isDefault` argument of `themeCss`.
- Resetting a picker to the default, or comparing the current choice with it.
- Do not use it to *pick* a different default for your app: that is `setColorTheme(id)` at start-up, or a `data-m-theme` attribute in your HTML.

## How it works

It is a constant string. `THEMES` lists the default first, and the compiled stylesheet of `hadi` is generated with `isDefault = true`, so before any script runs, a page with no `data-m-theme` already looks like HADİ. Changing the constant does not change what is compiled: the built CSS decides which theme answers without the attribute.

## Example

```ts
import { THEMES, DEFAULT_THEME, themeCss } from "march/theme";
import { colorTheme, setColorTheme } from "march/ui";

// Build: only the default theme's CSS targets a bare <html>.
const sheets = THEMES.map((t) => ({ id: t.id, css: themeCss(t, t.id === DEFAULT_THEME) }));

// App: a "reset appearance" action.
export const reset = () => { if (colorTheme() !== DEFAULT_THEME) setColorTheme(DEFAULT_THEME); };
```

## Common mistakes

- Assuming the value is a `ThemeDef`: it is only the id; the definition is `hadi`.
- Hard-coding `"hadi"` in several places: import the constant so a future change has one home.
