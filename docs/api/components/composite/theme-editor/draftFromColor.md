`draftFromColor(seed, name?)` starts a theme from a single accent color. It returns a complete `ThemeDraft` with
neutral surfaces tinted by the accent, standard success / warning / danger / info colors, a categorical palette and a
dark mode made by `deriveDark`. It is how `ThemeEditor base="scratch"` and the "From scratch" button begin.

## When to use

- A brand has one color and nothing else yet: **draftFromColor**.
- Start from a built-in look: **presetCopy** (an editable copy) or **presetDraft**.
- Turn an existing `ThemeDef` into a draft: **draftFromTheme**.

## How it works

Any CSS color works as `seed` (it is normalised to `#rrggbb`, alpha dropped). It becomes `primary`, `solid` (the
fill of main buttons) and the first of the eight `cat` colors, with `onSolid` chosen for readable text on it. Surfaces
are white and a page background nearly white with a trace of the accent; text is near-black tinted by the accent;
`muted` is moved until it passes 4.5:1. The status colors are ensured to reach 3:1 on white. `name` becomes the `id`
through `slug` ("My Theme" gives `my-theme`). The base is `null`; type is Inter in body and display, radius 10, and
shape, style and motion are the defaults.

## Parameters

- `seed` — the accent color: `"#0e7490"`, `"rgb(14 116 144)"` and similar.
- `name` — the theme's display name; default `"My theme"`. A name that does not start with a letter gets a `theme-` prefix (`theme-custom` when empty).

## Returns

A new `ThemeDraft`.

## Example

```tsx
import { ThemeEditor, draftFromColor, applyDraft } from "march/components/composite/theme-editor";

const ocean = draftFromColor("#0e7490", "Ocean");
applyDraft(ocean); // the app now wears it

export const Editor = () => {
  let $draft = ocean;
  return <ThemeEditor bind:value={$draft} storageKey={false} />;
};
```

## Common mistakes

- Passing a name and expecting it to be unique: the id is derived from it, so two themes named alike collide when registered.
- Expecting Inter to load: the draft only names the font; load it in your app or choose another stack.
