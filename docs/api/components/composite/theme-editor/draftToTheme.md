`draftToTheme(draft, allTokens?)` builds the `ThemeDef` of a draft: the object you give to `themeCss`, `defineTheme`-based
tooling or a theme registry. It is the bridge from the editor's plain data to the theme system, used by `draftCss`,
`draftCode` and `draftVars`.

## When to use

- Produce the stylesheet of a draft: `themeCss(draftToTheme(d))` (or `draftCss`, which also embeds the draft).
- Hand the definition to code that expects a `ThemeDef`: **draftToTheme**.
- Only the CSS variables of one mode: **draftVars**.

## How it works

The result is passed through `defineTheme`, which validates and freezes it. Colors of both modes, `font`, `display`,
`displayWeight` and `radius` are copied; `style` is included only when something differs from the defaults
(`draftStyle`); `multicolor` and `description` only when set; and `tokens` is `draftTokens(draft, allTokens)`, so
values equal to the built-in ones stay out and the stylesheet stays small. `allTokens: true` writes them all, which a
scoped preview needs because its element does not inherit the defaults of another theme.

## Parameters

- `draft` — a `ThemeDraft`.
- `allTokens` — `true` to include tokens equal to the built-in values. Default `false`.

## Returns

A `ThemeDef`. It throws if the definition is invalid, for example when `draft.id` is not kebab-case; drafts from
`normalizeDraft`, `draftFromColor` and the editor always are valid.

## Example

```ts
import { themeCss } from "march/theme";
import { draftFromColor, draftToTheme } from "march/components/composite/theme-editor";

const def = draftToTheme(draftFromColor("#0e7490", "Ocean"));
const css = themeCss(def); // write it to themes/ocean.css at build time
console.log(def.id, Object.keys(def.tokens ?? {}).length > 0);
```

## Common mistakes

- Calling it on a draft you edited by hand with an id like `My Theme`: it throws. Use `slug(name)`-style ids.
- Using `allTokens: true` for a shipped stylesheet: it is larger than needed.
