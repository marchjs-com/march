`spaceTokens(space = 4, density = "normal")` returns the spacing scale of a theme as a plain object of CSS variable names (without `--m-`) to `rem` values: `space-1` … `space-8`, plus control heights when the density is not normal.

## When to use

- Writing a build step or tool that needs the same spacing numbers as a theme, for example to preview a density in a theme editor.
- In a theme definition you rarely call it: set `style: { density: "compact" }` and `themeCss` calls it for you.

## How it works

The eight steps are multiples of the unit `space` (in px): 1, 2, 3, 4, 6, 8, 12, 16. Each is multiplied by the density factor (`"compact"` 0.875, `"normal"` 1, `"comfortable"` 1.125), divided by 16 and returned in `rem` with up to four decimals. With the default unit 4: `space-1` = `0.25rem` (4 px), `space-4` = `1rem`, `space-8` = `4rem`. When the density is not `"normal"` the result also has `control-h` (36 px x factor), `control-h-sm` (30 px x factor) and `control-h-lg` (44 px x factor); with `"normal"` these are left to the stylesheet's own defaults. An unknown density counts as 1.

## Example

```ts
import { spaceTokens } from "march/theme";

spaceTokens();                 // { "space-1": "0.25rem", "space-2": "0.5rem", ... "space-8": "4rem" }
spaceTokens(4, "compact");     // space-4 = "0.875rem", "control-h": "1.9688rem" (31.5 px) ...

// Turn it into CSS variables for a scoped preview.
const vars = Object.entries(spaceTokens(4, "comfortable")).map(([k, v]) => `--m-${k}: ${v};`).join(" ");
```

## Common mistakes

- Setting the tokens by hand in `tokens` and also `density` in `style`: both write the same variables; the later one wins. Use `density`.
- Expecting px: the values are `rem` strings, so they follow the user's root font size.
