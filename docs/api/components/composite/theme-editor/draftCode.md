`draftCode(draft)` writes the source of a `defineTheme` module for a draft: a file you can paste into your project and
keep under version control. It is what the editor's Export tab shows under "defineTheme", ready to copy or download as
`<id>.ts`.

## When to use

- Hand the theme to developers as code: **draftCode**.
- A stylesheet to load directly: **draftCss**. Plain data to store or exchange: **draftJson**.
- The same definition as an object at runtime: **draftToTheme**.

## How it works

The text has three parts. First the imports (`defineTheme`, `themeCss` from `march/theme`; `registerThemes` from
`march/ui`). Then `export const <name> = defineTheme({ … })` with the draft's `ThemeDef` (`draftToTheme`, without the
generated `swatches` field) printed as JSON with unquoted keys where they are valid identifiers; the constant name is
the id in camelCase (`my-night` becomes `myNight`). Last, a commented build step that writes `themes/<id>.css` with
`themeCss`, and a `registerThemes([{ id, name }])` line that offers the theme in `ThemePicker` / `ThemeMenu`. Only values
that differ from the built-in ones appear in `tokens`, so the module stays short.

## Parameters

- `draft` — a `ThemeDraft`.

## Returns

The module source, a string with LF newlines.

## Example

```ts
import { writeFileSync } from "node:fs";
import { draftCode, presetCopy } from "march/components/composite/theme-editor";

// generate src/themes/my-night.ts from a copy of the built-in Night Blue
const draft = presetCopy("night");
writeFileSync(`src/themes/${draft.id}.ts`, draftCode(draft));
```

## Common mistakes

- Running the generated file as it is and expecting the picker entry to load a stylesheet: it registers only `id` and
  `name`; add `href: "themes/<id>.css"` after you write the CSS (the commented step).
- Editing `name` later without regenerating: the id in the `import` name and file name come from the draft at that moment.
