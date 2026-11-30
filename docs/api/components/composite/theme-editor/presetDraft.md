`presetDraft(id)` returns a built-in theme as a `ThemeDraft`: `draftFromTheme` of the entry of `PRESETS` with that id.
The draft keeps the preset's own `id` and `name` and has `base` set to it, which makes it good for reading a preset's
values (what is Night Blue's radius? its dark `bg`?) but not for editing and registering, because a runtime theme must
not take a built-in id.

## When to use

- Read or compare a built-in theme's values, or test against one: **presetDraft**.
- An editable starting point to register or save: **presetCopy** (its own id and "(copy)" name).
- Colors from scratch: **draftFromColor**.

## How it works

It looks the id up in `PRESETS` (hadi, cream, night, neon, indigo, minimal, contrast, aurora, noir-gold, ember,
voyage, graphite, paper, mint, candy, studio today); an unknown id gives the HADİ draft, never an error. A new draft
object is made on every call, so you can change it freely.

## Parameters

- `id` — a built-in theme id such as `"night"`.

## Returns

A new `ThemeDraft`.

## Example

```ts
import { presetDraft, contrastAudit } from "march/components/composite/theme-editor";

const night = presetDraft("night");
console.log(night.name, night.dark.bg, night.shape.radius);
console.log(contrastAudit(night.dark).filter((c) => !c.ok).length, "pairs fail in Night Blue dark");
```

## Common mistakes

- Registering the result: `registerDraft(presetDraft("night"))` replaces the built-in `night` entry; use `presetCopy`.
- Typing an id wrongly and getting HADİ silently: check against `PRESETS.map((p) => p.id)`.
