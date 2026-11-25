# ImageEditor

A photo editor made of the photo parts. The **quick** variant is the profile / post flow: crop, pick a look and how
strong it is, nudge the light and colour, Done. Each step is one panel under the photo; a step rail at the bottom moves
between them and the panel slides in from that side. Nothing is baked until Done: the edit is a list of `march/image`
ops (crop, the look's ops at its strength, the adjustments), so undo / redo (Ctrl+Z, Ctrl+Shift+Z or the buttons)
walks back any step, and press-and-hold on the photo shows the original. Hovering a look shows it live before you pick
it. Beside Done the predicted file size updates a moment after each change.

```tsx
<ImageEditor src={file} aspect={1} shape="circle" onDone={(blob, ops) => upload(blob)} onCancel={close} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `src` | File / Blob / URL / image / canvas / Raster | — | URLs must be CORS-readable |
| `variant` | `"quick"` | `"quick"` | full, mobile, story, annotator and avatar variants come later |
| `tools` | `("crop" \| "filter" \| "adjust")[]` | all three | the steps and their order |
| `start` | step | the first | |
| `aspect` | number / `null` | — | a fixed crop ratio (1 for a profile photo) |
| `shape` | `"rect" \| "circle"` | `"rect"` | circle: round result, transparent outside (PNG) |
| `looks` | `Look[]` | the 13 built-in looks | `{ id, label, ops }` |
| `adjustments` | `EditorAdjustment[]` | exposure, contrast, highlights, shadows, warmth, saturation, vibrance, clarity | `QUICK_ADJUSTMENTS` |
| `output` | `ExportOptions` | JPEG 0.9, ≤ 1600 px wide | type, quality, width, height, maxBytes |
| `size` | boolean | `true` | the predicted file size beside Done |
| `initial` | `Partial<ImageEditorState>` | — | reopen an edit |
| `onDone` | `(blob, ops, state) => void` | — | |
| `onCancel` | `() => void` | — | the Cancel button shows only with it |
| `onChange` | `(ops, state) => void` | — | every change |
| `motion` | boolean | `true` | `false`: no slides, crossfades or springs |
| `alt` | string | — | describes the photo |
| `labels` | object | — | every text: editor, title, done, cancel, crop, filter, adjust, tools, size, working, `adjustments` by id |
| `class` | class | — | |

`editorOps(state, size)` turns a state into the op list (for saving, or rendering elsewhere with `render`).

## Accessibility

The editor is a labelled region; the steps are a toolbar (arrows move, Enter / Space pick); each adjustment is a
slider with its value spoken ("+0.50 EV"); the predicted size is a polite live region; undo / redo have shortcuts.
