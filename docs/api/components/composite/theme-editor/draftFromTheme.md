`draftFromTheme(def)` converts a `ThemeDef` (the object `defineTheme` returns) into a `ThemeDraft`, the plain-data form
the editor edits. It is how the built-in themes become editable (`presetDraft` is `draftFromTheme` of one of them) and
how a defineTheme JSON is imported. `draftToTheme` goes the other way.

## When to use

- Edit or extend a theme that already exists as a `ThemeDef`: **draftFromTheme**.
- A built-in theme by its id: **presetDraft(id)** or **presetCopy(id)**.
- A theme from one color: **draftFromColor**.

## How it works

The draft takes the definition's `id`, `name`, `description`, colors, fonts (`font`, `display`, `displayWeight`),
`radius` and the parts of `style` the draft has fields for (surface, glow, shadow kind, accent, tracking, icon stroke,
density and border width). `base` is set to the definition's id, so the editor highlights it among the starting
points. For a theme that is `alwaysDark`, the light side of the draft is filled from the dark colors. Everything the
`ThemeDef` does not say takes the built-in default: type sizes, spacing, shadow strength and motion.

Not read back: `def.tokens`, so extra custom tokens of the definition are lost on a round trip through a draft.

## Parameters

- `def` — a `ThemeDef`.

## Returns

A new `ThemeDraft`.

## Example

```ts
import { defineTheme } from "march/theme";
import { draftFromTheme, draftToTheme } from "march/components/composite/theme-editor";

declare const mine: Parameters<typeof defineTheme>[0]; // your theme definition
const draft = draftFromTheme(defineTheme(mine));
draft.shape.radius = 4; // tighten the corners
const sharper = draftToTheme(draft);
```

## Common mistakes

- Expecting `draftToTheme(draftFromTheme(def))` to equal `def`: custom `tokens` and fields the draft has no place for are dropped.
- Reusing the built-in `id` for the edited theme: give it its own (see `presetCopy`).
