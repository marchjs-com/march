# InlineEdit

A value shown as text that becomes an editor in place: a page title, a card name, a price in a table cell. A click
(or Enter, Space, F2 on the focused text) opens the editor on the same spot; Enter saves, Escape cancels and leaving
the field saves (or cancels, or stays open: `blur`). `onSave` may return a promise: the editor shows a spinner and
stays open until it settles; a rejection puts its message under the editor and keeps the draft. The text keeps
sizing the cell while the editor is open, so nothing around it moves.

```tsx
import { InlineEdit } from "march/entry";

let $title = "Quarterly report"
<InlineEdit bind:value={$title} label="Title" onSave={(v) => api.rename(doc.id, v)}
  validate={(v) => (v.trim() ? null : "A title is needed")} />
<InlineEdit bind:value={$notes} label="Notes" editor="textarea" placeholder="Add a note" />
<InlineEdit bind:value={$qty} label="Quantity" display={(n) => `${n} pcs`}
  editor={(ctx) => <NumberInput ref={ctx.ref} value={ctx.value()} onChange={ctx.setValue} min={1} />} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` / `bind:value` | `T` | `""` | the saved value; written after a successful save |
| `editor` | `"text"` · `"textarea"` · `(ctx) => node` | `"text"` | TextInput, Textarea (Ctrl / ⌘ + Enter saves) or your own; ctx: `value`, `setValue`, `save`, `cancel`, `busy`, `error`, `label`, `ref` |
| `onSave` | `(value) => unknown \| Promise` | | busy while it runs; a rejection shows its message, the editor stays open |
| `validate` | `(value) => string \| null` | | an error message keeps the editor open |
| `label` | `string` | | accessible name: the text reads "Title: Quarterly report", the editor is named "Title" |
| `placeholder` | `string` | "Click to edit" | shown when the value is empty (and in the editor) |
| `display` | `(value) => node` | text | how the value is shown |
| `blur` | `save` · `cancel` · `none` | `save` | what leaving the editor does (`none` for editors with popups) |
| `trigger` | `click` · `dblclick` | `click` | the pointer gesture that starts editing |
| `selectOnEdit` | `boolean` | `true` | select the text when editing starts |
| `buttons` | `boolean` | `false` | ✓ and × buttons next to the editor (touch screens) |
| `editing`, `onEditingChange` | `boolean`, `(on) => void` | | control or follow the editing state |
| `onCancel` | `() => void` | | Escape, the × button or blur="cancel" |
| `editIcon` | icon · `false` | pencil | the hint shown on hover and focus |
| `icons` | `{ save, cancel }` | ✓ × | the buttons' icons |
| `labels` | `{ placeholder, edit(label, text), hint, save, cancel, saving, failed }` | translated | every text |
| `motion` | `fade` · `none` · `false` · `(el, editing) => playback` | `fade` | how the text and the editor swap |
| `disabled`, `readonly`, `class` | | | locked: the text is shown, editing never starts |

## Accessibility

The value is a focusable element with role `button`, named "Label: value" (or by `labels.edit`) and described by
"Press Enter to edit". Enter, Space and F2 start editing; the editor gets the focus (its text selected) and is named
by `label`. Enter saves (Ctrl / ⌘ + Enter in a textarea), Escape cancels, and the focus goes back to the text. While
saving the editor is read-only and a spinner named "Saving…" shows; an error is a `role="alert"` line linked to the
editor with `aria-describedby`, and the editor is `aria-invalid`. Disabled text is `aria-disabled` and out of the tab
order. With reduced motion or `motion={false}` the swap has no fade.

## Composed of

TextInput and Textarea (the editors), IconButton (save / cancel), Spinner (busy).
