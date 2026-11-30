`registerDraft(draft)` offers a draft as a theme of its own in `ThemePicker` and `ThemeMenu`, without any stylesheet.
The entry is registered with `registerThemes` and a `load` function that returns `true` immediately, so the picker
never fetches a CSS file; while the theme is the app's color theme, its variables are written on `<html>` by a small
watcher that `registerDraft` starts the first time it runs.

## When to use

- Let the user pick the draft among the other themes but stay on the current look: **registerDraft**.
- Pick it as well, now: **applyDraft** (it calls `registerDraft` and then `setColorTheme`).
- A theme that is part of your app's code: `defineTheme` + `themeCss` at build time and `registerThemes` with `href`.

## How it works

The draft goes into a reactive map keyed by `draft.id`. The picker entry carries the draft's `name` and optional
`description`. Calling `registerDraft` again with the same `id` replaces both the map entry and the picker entry, and
the watcher re-writes the variables, so the page follows edits live. Registering a draft whose id belongs to another
`registerThemes` entry replaces that entry in the list.

## Parameters

- `draft` — a `ThemeDraft`. `id` (kebab-case), `name` and `description` are what the picker shows; the colors, type,
  shape, style and motion become CSS variables through `draftVars`.

Returns nothing.

## Example

```tsx
import { registerDraft, presetCopy } from "march/components/composite/theme-editor";
import { ThemePicker } from "march/ui";

// a user theme loaded from the server: offer it next to the built-in ones
const mine = { ...presetCopy("night"), name: "Team night" };
registerDraft(mine);

export const Picker = () => <ThemePicker />;
```

## Common mistakes

- Forgetting it only lives in memory; register again after every page load.
- Registering with `presetDraft(id)`: the id is a built-in one. Use `presetCopy(id)`.
