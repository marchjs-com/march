`normalizeDraft(value, base?)` is the gatekeeper for theme data of unknown quality: JSON from a file, an old saved
draft, an object from the network. It returns a complete `ThemeDraft` that is safe to give to the editor and to
`draftToTheme`, or `null` when the value is not a draft at all. `decodeDraft`, `importTheme`, the editor's saved-draft
loading and `bind:value` input all pass through it.

## When to use

- Load a draft from storage or a server: **normalizeDraft**.
- Text, not an object: **importTheme** parses it first and calls this.
- A brand-new draft: **draftFromColor** or **presetCopy**.

## How it works

The value must be an object with object `light` and `dark` members; otherwise `null`. Everything else is repaired:

- `name` defaults to `"My theme"`; `id` is kept only when it is kebab-case (`^[a-z][a-z0-9-]*$`), else made from the name
  with `slug`. `description` and `base` are kept only when strings; `multicolor` only when `true`.
- Colors: each of the 14 roles is kept if it is a non-empty string, else taken from `base`. `cat` is kept only with
  exactly 8 entries, `glow` with exactly 4, `brand` entries that have a string `color`. Color strings are not parsed
  or validated.
- Numbers are clamped: type `base` 10 to 24, `ratio` 1 to 1.7, `leading` 1 to 2.2, weights 100 to 900; shape
  `radius` 0 to 40, `spread` 0 to 2, `space` 2 to 8, `shadow` 0 to 3, `border` 0 to 4; style `glow` 0 to 1, `tracking` -0.08
  to 0.2, `iconStroke` 0.75 to 3; motion durations 0 to 2000 ms (`slow` 3000). A missing or non-numeric value takes the default.
- Choice fields (`density`, `surface`, `shadowKind`, `accent`) fall back to `"normal"`, `"soft"`, `"soft"`, `"solid"`
  when unknown. Fonts and easings need to be non-empty strings.

## Parameters

- `value` — anything.
- `base` — the draft that supplies missing colors, fonts and radius. Default: `draftFromColor("#f2801f")`.

## Returns

A `ThemeDraft` or `null`.

## Example

```ts
import { normalizeDraft, draftToTheme } from "march/components/composite/theme-editor";

const raw = JSON.parse(localStorage.getItem("theme") ?? "null");
const draft = normalizeDraft(raw);
if (draft) document.title = draftToTheme(draft).name; // safe: the draft is complete and in range
```

## Common mistakes

- Expecting colors to be checked: `"banana"` stays `"banana"`; run `contrastAudit` for quality, not validity.
- Passing a `ThemeDef` (it has `light`/`dark` but different fields): use `importTheme` or `draftFromTheme`.
