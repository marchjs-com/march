`Combobox` is a text field with a list of suggestions under it: the person types a few letters, the list narrows to the
matching options, and arrow keys plus Enter (or a click) pick one. The options can be a fixed list you pass in, or come
from an async `search(q)` function that asks your server as the person types. With `multiple` the picks become chips in
the field and the value is an array; with `allowCustom` the typed text itself can become the value.

## When to use

- One value from a long list (countries, districts, products) where typing is faster than scrolling: **Combobox**.
- Options that live on the server and must be searched: **Combobox** with `search`.
- Several values from a long list, shown as chips: **MultiSelect** (Combobox with `multiple` preset) or `multiple`.
- A short fixed list (up to about ten): **Select**, **Segmented** or **ChoicePicker**; nobody wants to type to choose
  among three items.
- Free text with suggestions you do not require (tags anyone can invent): Combobox with `allowCustom`.

## How it works

The component runs once and returns a wrapper `div` with (in `multiple` mode) the chips, the `<input role="combobox">`
and, while open, a floating panel with an `OptionList`. Focus never leaves the input: the highlighted row is a signal
announced through `aria-activedescendant`.

- **Static options** are normalised once per change of `options` and filtered on every keystroke: a case- and
  accent-insensitive match on the label or the hint (`"ist"` finds "İstanbul"). At most `limit` rows are shown.
- **Async search.** Typing calls `search(q)` after `debounce` ms, but only once the text has `minChars` characters;
  shorter text shows "Type to search". While a request runs the list says "Searching…"; a thrown error shows "Search
  failed: …". Each request gets a number and only the latest answer is used, so a slow early answer never overwrites a
  newer one. Pending requests are cancelled when the component is removed.
- **Labels for values.** The field shows the label of the current value, looked up in the static options, then in
  options already picked from search results, then through `labelOf(value)`, else `String(value)`.
- **Single mode.** Picking writes the option's value, closes the list and puts its label in the field. Leaving the field
  (or Escape) without picking puts the label of the current value back, so half-typed text is thrown away. Clearing the
  text writes `null` unless the control is `required`.
- **Multiple mode.** Picking toggles the value in the array (a second pick removes it), clears the text and keeps the
  list open. Backspace in an empty field removes the last chip; each chip has a remove button.
- **Custom values.** With `allowCustom`, Enter while no option is highlighted (nothing matches, or the list is closed)
  writes the trimmed text itself (single) or adds it (multiple). When an option is highlighted, Enter picks it.

## Props

- `value` / `bind:value` — the picked option's value (`null` default), or an array with `multiple` (`[]` default).
- `options` — `[value]`, `[{ value, label, hint?, disabled? }]` or a comma-separated text. Accepts a signal / getter.
- `search(q)` — returns options (or a Promise of them) for the typed text; when given, `options` are not filtered.
- `debounce` — ms to wait after the last keystroke before `search`. Default `250`.
- `minChars` — characters needed before searching. Default `0` with static options, `1` with `search`.
- `limit` — most rows shown from static options. Default `50`.
- `placeholder` — placeholder of the input.
- `renderOption(option)` — draw a row yourself (avatar + name). Default: label with the hint at the end.
- `labelOf(value)` — label for a value that is in no option (an id loaded from the URL).
- `allowCustom` — typed text may become the value.
- `multiple` — array value with chips. Read once.
- `onSelect(option)` — called with the whole option object on each pick (not on custom text).
- `labels` — `{ searching, typeToSearch, noResults, searchFailed(message), remove(label) }` for the built-in texts.
- `removeIcon` — the chip's remove button: `false` hides it (Backspace still removes), or a node / text / `() => node`.
- `id`, `name`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `describedby`, `labelledby`, `onFocus`,
  `onBlur`, `class` — the common control props, on the input.

## Events

`onChange(value)` after every change of the value; `onSelect(option)` when an option is picked; `onBlur(e)` when the
input loses focus (after the list closes).

## Example

```tsx
import { Combobox } from "march/ui";
import { Field } from "march/forms";

type User = { id: number; name: string; email: string };

function AssignForm(props: { findUsers: (q: string) => Promise<User[]>; towns: string[] }) {
  let $town: string | null = null;
  let $owner: number | null = null;
  let $tags: string[] = [];
  return <>
    <Field label="District">
      {/* static list, filtered as you type */}
      <Combobox bind:value={$town} options={props.towns} placeholder="Start typing" />
    </Field>
    <Field label="Owner">
      {/* server search: results become { value, label, hint } */}
      <Combobox bind:value={$owner} minChars={2}
        search={async (q) => (await props.findUsers(q)).map((u) => ({ value: u.id, label: u.name, hint: u.email }))} />
    </Field>
    <Field label="Tags">
      {/* chips; new tags can be typed and confirmed with Enter */}
      <Combobox bind:value={$tags} multiple allowCustom options="bug, feature, docs" />
    </Field>
  </>;
}
```

## Accessibility and keyboard

The WAI-ARIA combobox pattern: the input has `role="combobox"`, `aria-expanded`, `aria-controls` and
`aria-autocomplete="list"`; the list is a `role="listbox"` and the active row is announced through
`aria-activedescendant`. Keys: ↓ / ↑ open the list or move (wrapping around), Ctrl+Home / Ctrl+End first / last,
PageUp / PageDown ten rows, Enter picks, Escape closes and restores the text, Tab closes. Loading, empty and error states
are `role="status"`, so screen readers hear them. Chips' remove buttons are named "Remove Ada" (change it with
`labels.remove`).

## Common mistakes

- Setting the value from outside (after a page reload) and expecting the field to show the label from search results:
  the label of a searched value is known only after it was picked. Give `labelOf` for values set from outside.
- Using `options` and `search` together: with `search`, the static options are only used to find labels, never shown.
- Expecting typed text to stay in a single-value field without `allowCustom`: it is replaced by the current label when
  the field loses focus.
- Mutating the `multiple` array yourself: assign a new array (`$tags = [...$tags, "x"]`).
