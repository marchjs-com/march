`MultiSelect` lets a person pick several values in one field: languages they speak, the teams that see a document,
the labels of an issue. Chosen values show as chips inside the field, each with its own remove button; typing filters
the options in a list under the field, and picking an option adds (or removes) its chip. It is a `Combobox` with
`multiple` switched on, so it has the same two sources of options — a static `options` list filtered as you type, or
an async `search(q)` that asks your server — and the same keyboard.

## When to use

- Several values from a long or searchable list: **MultiSelect**.
- Several values from a short, always-visible list (up to ~7): **CheckboxGroup** shows every choice at once.
- One value from a searchable list: **Combobox**; from a short list: **Select**, **RadioGroup** or **Segmented**.
- Free text items the person invents (tags, e-mail addresses): MultiSelect with `allowCustom`, or **ListEditor** when
  order and in-place editing matter.

## How it works

`MultiSelect(props)` calls `Combobox` with `multiple` forced on and the class `m-multiselect` added. Everything else is
Combobox:

- The value is an array (default `[]`). Picking an option that is already chosen removes it, so the list works as a
  toggle; the list stays open after a pick and the typed text is cleared.
- Options are `[value]`, `[{ value, label, hint?, disabled? }]` or a comma-separated text. Values keep their type
  (numbers stay numbers; objects are compared by content).
- With static `options` the list filters by label and hint, ignoring case and accents, and shows at most `limit` (50).
- With `search(q)` the call is debounced (`debounce`, 250 ms), starts after `minChars` (1), shows "Searching…", and late
  answers are ignored. Chosen options keep their labels even when they leave the search results; for values that were
  never in a result, `labelOf(value)` gives the chip text.
- Backspace in the empty field removes the last chip. `allowCustom` lets Enter add the typed text as a value.
- `disabled` / `readonly` keep the chips but hide their remove buttons and stop the list from opening.

## Props

- `value` / `bind:value` — `T[]`, default `[]`; `onChange(values)` is called with the new array.
- `options` — static options (see above); may be a function for a live list.
- `search` — `(q) => options | Promise<options>`, options from your server.
- `debounce` (250), `minChars` (0 static / 1 async), `limit` (50) — search timing and list length.
- `placeholder` — text of the empty field.
- `labelOf` — `(value) => string`, chip text for a value not in the options.
- `allowCustom` — Enter adds the typed text.
- `renderOption` — `(option) => node`, draw a row of the list yourself.
- `onSelect` — `(option) => void`, called on every pick.
- `removeIcon` — `false` hides the chips' remove buttons (Backspace still removes); a node replaces the "×".
- `labels` — `{ searching, typeToSearch, noResults, searchFailed(message), remove(label) }`.
- Common control props: `id`, `name`, `required`, `invalid`, `aria-label`, `onBlur`, `class`.

## Events

`onChange(values)` after every add or remove; `onSelect(option)` when an option in the list is picked.

## Example

```tsx
import { MultiSelect, Field } from "march/ui";

function ShareDialog(props: { findTeams: (q: string) => Promise<{ id: number; name: string }[]> }) {
  let $languages = ["en"];
  let $teamIds: number[] = [];
  return <div>
    <Field label="Languages">
      <MultiSelect bind:value={$languages}
        options={[{ value: "en", label: "English" }, { value: "tr", label: "Turkish" }, { value: "de", label: "German" }]} />
    </Field>
    {/* async: the server returns teams for the typed text */}
    <Field label="Teams with access">
      <MultiSelect bind:value={$teamIds} placeholder="Search teams"
        search={async (q) => (await props.findTeams(q)).map((t) => ({ value: t.id, label: t.name }))} />
    </Field>
  </div>;
}
```

## Accessibility and keyboard

The field follows the WAI-ARIA combobox pattern: focus stays in the text input (`role="combobox"`, `aria-expanded`,
`aria-controls`), the highlighted option is announced through `aria-activedescendant`, and the list is an
`aria-multiselectable` listbox. ↓ / ↑ open the list and move, Enter picks, Escape closes, Tab leaves, Backspace in the
empty input removes the last chip. Each chip's remove button is named "Remove English"; long chip labels scroll instead
of wrapping. Loading, empty and error states are `role="status"`.

## Common mistakes

- Binding a single value: the value is always an array; use Combobox for one value.
- Mutating the bound array (`$langs.push("fr")`): assign a new array so the chips update.
- Returning bare ids from `search` and expecting names on the chips: return `{ value, label }` or give `labelOf`.
- Showing a seven-item list in MultiSelect: CheckboxGroup lets people see every option without typing.
