`applyDraft(draft)` makes the whole app look like a theme draft right now: it registers the draft as a runtime theme
(`registerDraft`) and then selects it with `setColorTheme(draft.id)`. It is what the "Apply to the app" button of
`ThemeEditor` calls, and what you call when you hold a draft (from `ThemeEditor`, a share link or storage) and want to
show it without writing a stylesheet first.

## When to use

- Preview or apply a draft the user made in the editor: **applyDraft**.
- Only offer the draft in a theme picker without switching to it: **registerDraft**.
- A finished theme that ships with your app: build its CSS with `themeCss(draftToTheme(d))` (or `draftCss`) at build
  time and register it with `registerThemes` and an `href`; do not depend on a runtime draft in production.

## How it works

The draft's variables for the current mode (`draftVars`) are written on `<html>` through the CSSOM, never as a
`style` attribute. An effect keeps them in step: when the light / dark mode changes (or the OS preference, in
`system` mode) the variables are swapped, and when another color theme is chosen they are removed again. Calling
`applyDraft` again with an edited draft that has the same `id` updates the colors in place.

## Parameters

- `draft` — a `ThemeDraft` (see `draftFromColor`, `presetCopy`, `normalizeDraft`). Its `id` must be a kebab-case
  string; it becomes the `data-m-theme` value and the picker entry.

Returns nothing. Writing the variables needs a document (a browser).

## Example

```tsx
import { applyDraft, importTheme } from "march/components/composite/theme-editor";

function applyPasted(text: string): void {
  const draft = importTheme(text); // JSON, CSS or a share link
  if (draft) applyDraft(draft); // the whole app switches now
}
```

## Common mistakes

- Expecting the draft to survive a reload. `setColorTheme` remembers the chosen id, but the draft itself lives in
  memory: save it (`draftJson`, storage) and call `applyDraft` or `registerDraft` again at startup.
- Reusing a built-in id (`hadi`, `night`). A runtime theme with a built-in id is confusing; use `presetCopy`, which
  gives the copy its own id (`my-night`).
