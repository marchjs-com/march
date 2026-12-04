# MentionInput

A Textarea where trigger characters open suggestions at the caret: `@` for people, `#` for topics, any text you list.
Each trigger has its own static `items` or async `search(query)`, row drawing and token colour. A chosen item becomes a
token: the text gets `@Ayşe Yılmaz ` and the value keeps `{ trigger, id, label, start, end }` for it. Tokens follow the
edits around them, become plain text when edited inside, and go whole with Backspace right after them (Delete right
before). A highlight layer behind the textarea draws them as tinted pills.

```tsx
<MentionInput bind:value={$post} placeholder="Write something…" triggers={[
  { char: "@", search: (q) => api.people(q), renderOption: (p) => <PersonRow person={p} /> },
  { char: "#", items: topics, color: "brand-green" },
]} onMention={(m) => notify(m.id)} />
// $post() → { text: "Hi @Ayşe Yılmaz, see #news", mentions: [{ trigger: "@", id: 7, label: "Ayşe Yılmaz", start: 3, end: 15 }, …] }
mentionMarkup($post())  // "Hi @[Ayşe Yılmaz](7), see #[news](n)"; pass your own (m) => string
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` / `bind:value` | `{ text, mentions }` | `{ text: "", mentions: [] }` | |
| `triggers` | `[{ char, items?, search?, renderOption?, color?, minChars?, labelOf? }]` | `[{ char: "@" }]` | `labelOf(item)`: the text after the trigger (default `label`) |
| `placeholder`, `rows` (3), `autosize` (true) | | | the Textarea's |
| `debounce` | ms | `200` | async search |
| `limit` | number | `8` | suggestions shown |
| `suffix` | string | `" "` | after a picked token (not doubled when one follows) |
| `highlight` | boolean | `true` | `false`: plain textarea text (the value still keeps the tokens) |
| `motion` | `false` / `"none"` | on | a new token fades in on the motion engine |
| `labels` | `{ searching, noResults, searchFailed(message) }` | translated | |
| `onMention(mention, item)`, `onTextChange(text)` | | | |
| `id`, `name`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `class` | | | |

Helpers: `mentionMarkup(value, format?)` writes each token as `format(m)`; `shiftMentions(prev, next, mentions, caret?)`
is the rule tokens follow on an edit.

## Accessibility

A trigger counts at the start of the text or after a space or an opening mark. While the list is open: ↑ / ↓ move,
Enter or Tab pick, Escape closes (it stays closed for that trigger until the caret leaves it). The textarea carries
`aria-autocomplete="list"`, `aria-expanded`, `aria-controls` and `aria-activedescendant`; the list is a listbox
(OptionList) with a `role="status"` line while searching. The highlight layer is `aria-hidden`: readers get the
textarea's own text.

## Composed of

Textarea (the field, autosize), OptionList (the suggestions, `keys={false}`, driven by the list-nav behavior from the
textarea) in the shared floating panel anchored to the caret (`virtualAnchor` on a zero-width marker in the highlight
layer; outside presses and Escape through the dismiss behavior). The token entrance is `play()`.
