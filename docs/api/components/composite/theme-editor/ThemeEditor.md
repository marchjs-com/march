`ThemeEditor` is a theme builder. A person starts from a built-in theme or from one accent color, edits the colors of the
light and dark mode, the type, the shape, the look and the motion, watches the result in a live preview made of real
components, and takes the theme out as code, CSS, JSON or a share link. It is a large component: its body, the Colors
tab, the preview, saving and the other tabs load as separate chunks, and it is imported from its own path, not from
`march/ui`.

## When to use

- Let users (or your designers) customise the app's look and keep it: **ThemeEditor**.
- Only switch between existing themes: `ThemePicker` or `ThemeMenu`.
- Edit one color: `ColorPicker`. Edit one easing: `EasingCurveEditor`.

## How it works

The editor owns a **draft**, plain JSON-safe data (`ThemeDraft`), and every control changes it as one undo step.
Everything else is derived from the draft by pure functions (`draftVars`, `draftToTheme`, `draftCode`, `draftCss`,
`contrastAudit` …).

- **Start**: the draft comes from `value` (or `bind:value`); if there is none, from a share link in the URL
  (`share`), then from the saved draft (`storageKey`), then from `base`: a preset (`"hadi"` by default) as a copy with
  its own id, or `"scratch"`, one accent color.
- **Tabs**: Colors (every role for light and dark with a `ColorPicker`, tone scale, contrast audit with one-click fixes),
  Typography (fonts, base size, scale ratio, line heights, weights), Shape (radius, spacing, density, shadows, border
  width), Style (panels, glow, shadow kind, gradient accent, tracking, icon stroke), Motion (durations and three easing
  curves) and Export (defineTheme code, CSS, JSON, import, share link, add to the theme picker).
- **Preview**: a small app screen made of real components inside a scope with `data-m-theme` and the draft's variables,
  in light or dark, LTR or RTL, with or without motion. It never touches the rest of the page.
- **Apply to the app** switches the whole app to the draft (`applyDraft`); pressing it again returns to the previous
  theme. While applied, edits and renames update the app live.
- **Save** writes the draft to local storage under `storageKey`. With `warnUnsaved`, leaving the page with changes asks first.
  Undo / redo (buttons or Ctrl/Cmd+Z) walk the history.

## Props

- `value` / `bind:value` — the `ThemeDraft`. `setValue` and `onChange` get every new draft.
- `base` — start preset id or `"scratch"`; default `"hadi"`. Used only when there is no value.
- `tabs` — which sections to show (`"colors" | "type" | "shape" | "style" | "motion" | "export"`); default all.
- `preview` — `false` hides the live preview (the editor then fills one column). `previewControls` hides the light /
  dark, LTR / RTL and reduced-motion switches above it.
- `storageKey` — default `"theme-editor"`; `false` turns saving off (and the Save button).
- `share` — read `?theme=…` on start (default `true`). `warnUnsaved` — default `true`.
- `onSave` — called with the draft when saved. `readonly` — look, do not change.
- `presets`, `nameField`, `historyButtons`, `applyButton` — hide the "Start from" row, the name field, the undo / redo
  buttons or the Apply button (each default `true`).
- `labels` — your own frame texts; texts inside tabs follow the locale pack (`messages(locale, { … })`).
- `class` — extra classes on the root `m-te`.

## Example

```tsx
import { ThemeEditor, draftCss, type ThemeDraft } from "march/components/composite/theme-editor";
import { Button } from "march/ui";

export function ThemeSettings() {
  let $draft: ThemeDraft | null = null;
  return (
    <>
      <ThemeEditor bind:value={$draft} base="night" tabs={["colors", "shape", "export"]} onSave={(d) => console.log("saved", d.id)} />
      {/* the user's theme as a stylesheet, e.g. to upload */}
      <Button disabled={!$draft} on:click={() => $draft && navigator.clipboard.writeText(draftCss($draft))}>Copy CSS</Button>
    </>
  );
}
```

## Accessibility and keyboard

The editor is a named group; each control has a name (token buttons say the role and the color, sliders are labelled by
their row). Tabs move with the arrow keys; token buttons, presets and tones are toggle buttons (`aria-pressed`).
Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z undo and redo outside text fields. The contrast summary is a live region and import errors are
alerts. The preview is a named region; its reduced-motion switch sets its durations to 0. Layout uses logical properties.

## Common mistakes

- Importing it from `march/ui`: it is not in the barrel; import from `march/components/composite/theme-editor`.
- Expecting `bind:value` to be saved: it is the live draft; saving is the Save button (storage) or your own code.
- Using `storageKey` in two editors on one page: they overwrite each other's saved draft; give each its own key.
