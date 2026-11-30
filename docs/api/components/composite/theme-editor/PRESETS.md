`PRESETS` is the list of the built-in themes as `ThemeDef` objects, the same list `THEMES` from the theme module holds.
`ThemeEditor` draws its "Start from" buttons from it, and `presetDraft` / `presetCopy` look themes up in it by `id`.

## When to use

- List the built-in themes (to build your own picker with names and ids): **PRESETS**.
- A theme as editable data: **presetDraft(id)** or **presetCopy(id)**.
- The picker UI for the app's themes: `ThemePicker` / `ThemeMenu` from `march/ui` (they also show runtime themes).

## How it works

It is a read-only array. Today it holds sixteen themes: `hadi`, `cream`, `night`, `neon`, `indigo`, `minimal`,
`contrast`, `aurora`, `noir-gold`, `ember`, `voyage`, `graphite`, `paper`, `mint`, `candy` and `studio`. Each has an `id`,
a display `name`, a `description`, and its light and dark colors, fonts and radius. The array is its own module
(`starts.ts`) so that the editor loads the preset definitions only when something offers or opens a preset.

## Type

`readonly ThemeDef[]`.

## Example

```ts
import { PRESETS, presetCopy } from "march/components/composite/theme-editor";

for (const p of PRESETS) console.log(`${p.id}: ${p.name} (${p.description ?? ""})`);

const names = PRESETS.map((p) => p.name); // "HADİ", "Classic Cream", "Night Blue", …
const mine = presetCopy(PRESETS[2]!.id); // an editable copy of the third one
console.log(names.length, mine.id);
```

## Common mistakes

- Mutating an entry: the definitions are shared and frozen; copy with `presetCopy`.
- Hard-coding the count or the order: new built-in themes can be added; look up by `id`.
