`presetCopy(id)` is `presetDraft(id)` made ready for editing: the same colors, type, shape and motion, but with its own
identity. The id becomes `my-<id>` (`my-night`) and the name `<name> (copy)` ("Night Blue (copy)", translated by the
current locale). `ThemeEditor` starts from it, and its preset buttons use it.

## When to use

- An editable draft from a built-in look to save, share or register: **presetCopy**.
- Only reading a preset: **presetDraft**.
- A theme from a single color: **draftFromColor**.

## How it works

A runtime theme (`registerDraft`, `applyDraft`, the editor's Apply) is selected by `data-m-theme="<id>"`. If the copy
kept `night`, its variables would fight with the built-in stylesheet of the same id, so the copy gets a different one.
The name goes through `t`, so the "(copy)" suffix follows the locale pack. `base` stays the
original preset id; the editor uses that to highlight the starting point, and the name stays editable.
An unknown id gives a copy of HADİ (`my-hadi`).

## Parameters

- `id` — a built-in theme id (`"hadi"`, `"night"`, `"mint"` …).

## Returns

A new `ThemeDraft`.

## Example

```tsx
import { ThemeEditor, presetCopy } from "march/components/composite/theme-editor";

export function Brand() {
  let $draft = { ...presetCopy("night"), name: "Acme night" };
  return <ThemeEditor bind:value={$draft} base="night" storageKey="acme-theme" />;
}
```

## Common mistakes

- Changing the name and expecting the id to follow: it does not, set `id` (kebab-case) yourself, or use `slug(name)`.
- Stacking copies: `presetCopy("my-night")` is unknown and falls back to HADİ; copy from the original id.
