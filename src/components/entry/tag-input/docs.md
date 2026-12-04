# TagInput

Free tags typed into one field. The value is an array of strings. Typing or pasting a delimiter (`,` `;` Tab, a new
line) splits the text into tags, Enter adds what is typed, Backspace on the empty field removes the last tag. With
`suggestions` (or an async `search`) the field is a Combobox: matching suggestions open under it, chosen ones leave the
list, and when nothing matches the list says `Press Enter to add "…"`. Tags are Chips with a colour token each, reorder
by dragging or from the keyboard, and enter, leave and move on the motion engine.

```tsx
<Field label="Topics"><TagInput bind:value={$topics} suggestions={topics} max={8} counter color="auto" /></Field>
<TagInput bind:value={$emails} placeholder="name@example.com" delimiters={[",", " ", ";"]}
  validate={(t) => /^[^@\s]+@[^@\s]+$/.test(t) || "Not an e-mail address"} transform={(t) => t.trim().toLowerCase()} />
<TagInput bind:value={$labels} search={(q) => api.labels(q)} colorOf={(t) => labelColors[t]} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` / `bind:value` | `string[]` | `[]` | |
| `suggestions` | `[tag]`, `[{ value, label, hint }]` or `"a, b"` | — | static list (Combobox `options`) |
| `search` | `(q) => options \| Promise<options>` | — | async list; `debounce` (250), `minChars` |
| `delimiters` | `string[]` | `[",", ";", "\t", "\n"]` | Enter always adds |
| `max` | number | — | full: the field turns read-only, its placeholder says so; `counter` shows "3 / 8" |
| `duplicates` | boolean | `false` | a duplicate pulses the existing tag and shows an error |
| `caseSensitive` | boolean | `false` | "React" = "react" by default |
| `validate` | `(tag, tags) => true \| false \| message` | — | refused tags stay in the field with the message |
| `transform` | `(text) => tag` | trim | `""` drops it |
| `color` | colour token or `"auto"` | — | `"auto"`: a stable cat-1…8 per tag |
| `colorOf` | `(tag) => token` | — | wins over `color` |
| `reorder` | boolean | `true` | drag (touch: hold 250 ms) and Alt / Ctrl + arrows |
| `addOnBlur` | boolean | `true` | text left in the field becomes a tag when the focus leaves the control |
| `size` | `"sm" \| "md"` | `"md"` | tag size |
| `renderTag` | `(tag, index) => node` | the tag (or its suggestion label) | inside of a tag |
| `renderOption` | `(option) => node` | label + hint | a suggestion row |
| `removeIcon` | `false`, node, icon | "×" | `false`: no button (Backspace / Delete still remove) |
| `motion` | `false`, `"none"` or `{ enter, exit, move, duration }` | pop / scale / glide, 320 ms | presets: fade, scale, rise, slide, pop, flip |
| `labels` | `{ tag, remove, added, removed, moved, duplicate, invalid, limit, enterToAdd, searching, typeToSearch, searchFailed }` | translated texts | every text it writes |
| `onAdd`, `onRemove`, `onInvalid(tag, why, message)` | | | `why`: invalid, duplicate, limit |
| `id`, `name`, `placeholder`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `class` | | | `name`: a hidden input with the tags joined by "," |

## Keyboard

| Where | Key | |
|---|---|---|
| field | Enter / a delimiter | adds the typed tag (Enter on a highlighted suggestion picks it) |
| field | Backspace (empty) | removes the last tag |
| field | ← at the start (→ in RTL) | focus moves to the last tag |
| tag | ← / → / Home / End | moves between tags (→ on the last goes back to the field) |
| tag | Alt or Ctrl + ← / → / Home / End | moves the tag (announced: "React moved to position 2 of 5") |
| tag | Backspace / Delete | removes it; Escape / Enter: back to the field |

## Accessibility

The field box is a `role="list"`; every tag and the text field are `role="listitem"`. A tag is named "React, 2 of 5",
its remove button "Remove React". Adding, removing and moving are announced in a polite live region; a refused tag's
message is a `role="alert"` linked to the field with `aria-describedby`. The text field is Combobox's WAI-ARIA combobox.

## Composed of

Combobox (the text field with suggestions, async search, list keys and the list panel; used in single mode, its value is
reset after each pick), TextInput (the field when there is nothing to suggest) and Chip (each tag, coloured through
`data-m-color`). Dragging is the drag behavior with `dragGhost`; moving focus between tags is `roving()`; the
animations are `animateList` (motion/list.ts, imported only when motion is on) and `play()` for the pulse and the shake.
Combobox's own `multiple` chips are not used: they cannot take a colour, focus, drag or validation per tag.
