`draftCss(draft)` returns the stylesheet of a theme: the CSS `themeCss(draftToTheme(draft))` makes, with the draft
itself encoded in a first-line comment (`/* m-theme-editor <code> */`). Load the file in your app (or a `<link>`) and the
theme works; paste it back into the editor's Import field and the whole draft returns, not only the colors.

## When to use

- A stylesheet to ship or download (the Export tab's "CSS", saved as `<id>.css`): **draftCss**.
- Only the CSS, without the comment: `themeCss(draftToTheme(d))` from `march/theme`.
- Source code instead of CSS: **draftCode**.

## How it works

The comment is `encodeDraft` output, which `importTheme` finds by its `m-theme-editor` marker and decodes with
`decodeDraft`. Without the comment a CSS file would give back only colors, fonts and radius (see `importTheme`), because
CSS cannot hold the editor's other settings, such as the spacing unit or the shadow strength, in a recoverable form.
The CSS is scoped by `[data-m-theme="<id>"]`: a light block, then the dark mode under `prefers-color-scheme` and `data-theme="dark"`.

## Parameters

- `draft` — a `ThemeDraft`.

## Returns

The CSS text, a string.

## Example

```ts
import { writeFileSync } from "node:fs";
import { draftCss, importTheme, draftFromColor } from "march/components/composite/theme-editor";

const draft = draftFromColor("#0e7490", "Ocean");
const css = draftCss(draft);
writeFileSync("public/themes/ocean.css", css);
console.log(importTheme(css)?.name); // "Ocean": the comment restores everything
```

## Common mistakes

- Minifying the file and removing the first comment: the stylesheet still works, but it is no longer fully importable.
- Registering the theme with `registerThemes` without `href`: the picker needs `href: "themes/ocean.css"` to load it.
