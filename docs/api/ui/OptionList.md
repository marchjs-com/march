`OptionList` draws a list of choices meant to live inside a panel, a popover or a sidebar: a theme picker (Light,
Dark, System), an accent colour list, a "block type" menu in an editor, the suggestions under a search field. Each row
can have a lead (an icon, a colour swatch, an avatar), a label, a hint, a trailing part (a badge, a shortcut) and a
tick on the chosen one. The same list can act as a group of radio choices, a listbox (one or several values) or a menu
of commands, and either takes keyboard focus itself or is steered by the keys of a text field next to it.

## When to use

- Choices with icons or hints inside a panel or popover: **OptionList**.
- A plain choice inside a form: **RadioGroup**, **Select** or **Segmented** (they carry the form-control wiring).
- A text field with suggestions as a complete control: **Combobox** (it is built on OptionList).
- A button that opens a menu of commands: **Dropdown** / **Menu**; use OptionList inside your own panel when you need
  rows with leads, hints and ticks.

## How it works

The component runs once; the rows are redrawn when `options` changes (it may be an accessor). Each row is a
`ListRow`, and rows with the same `group` follow one `SectionLabel` heading.

- **Roles.** `mode="radio"` (default): a `radiogroup` of `radio` rows with `aria-checked`. `mode="listbox"` or
  `multiple`: a `listbox` of `option` rows with `aria-selected`. `mode="menu"`: `menuitem` rows; with a `value` they
  become `menuitemradio` and keep a tick. With `keysFrom` or `keys={false}` the list is always a listbox.
- **Value.** `value` may be a signal (read and written), `bind:value`, a plain value or an accessor; without it the
  list keeps its own choice. With `multiple` the value is an array and a pick toggles a value in or out. A menu without
  a value is a list of commands: nothing stays chosen, only `onPick` is called.
- **Focus mode** (default): every row is a button, one of them in the Tab order (the chosen row, else the first
  enabled one); arrow keys, Home, End, Page Up / Down move focus and skip disabled rows.
- **Field mode** (`keysFrom`): focus stays in the field you name. OptionList listens to its keys, sets
  `aria-controls` and `aria-activedescendant` on it, highlights a row (`active`) and scrolls it into view. Removing the
  list removes those listeners and attributes.
- **Driven mode** (`keys={false}`): no listener at all; rows get ids `<id>-<index>` and the highlight follows your
  `active` signal. Combobox uses this.

## Props

- `options` — `OptionItem[]` or an accessor: `{ value, label, hint?, icon?, trailing?, disabled?, group? }`.
- `value` / `bind:value` — the chosen value (an array with `multiple`).
- `onPick` — `(value, item, event) => void` on click, Enter or Space.
- `multiple` — several values (forces the listbox role).
- `mode` — `"radio"` (default), `"listbox"` or `"menu"`.
- `keysFrom` — an element or `() => element`: the field whose keys drive the list.
- `active` — a `Signal<number>` for the highlighted row in field / driven mode.
- `keys` — `false` for driven mode.
- `label` — the list's accessible name.
- `id` — the list's id (default generated); rows get `<id>-<index>`.
- `check` — the tick: `true` (default), `false`, your icon, or `() => node`.
- `columns` — rows per line (a grid; arrows move in two directions).
- `size` — `"sm"` or `"md"` (default). `inline` — hint beside the label instead of under it.
- `overflow` — `"ellipsis"` (default) or `"wrap"` for long labels.
- `empty` — shown with no options (default "No results"); `false` for nothing.
- `renderOption` — `(item, { selected, active, index }) => node`, the inside of a row drawn by you.
- `class` — on the list.

## Events

`onPick(value, item, event)` for every choice (`event` is `null` when a field's Enter picked). A bound value is written
before `onPick` runs.

## Example

```tsx
import { OptionList, SearchBox } from "march/ui";
import { sun, moon, monitor } from "march/icons";

function AppearancePanel(props: { commands: { value: string; label: string }[]; run: (id: string) => void }) {
  let $theme = "system";
  let $q = "";
  let input: HTMLInputElement | undefined;
  const $matches = props.commands.filter((c) => c.label.toLowerCase().includes($q.toLowerCase()));
  return <div class="panel">
    <OptionList bind:value={$theme} label="Theme" options={[
      { value: "light", label: "Light", icon: sun },
      { value: "dark", label: "Dark", icon: moon, hint: "Easy on the eyes at night" },
      { value: "system", label: "System", icon: monitor },
    ]} />
    {/* suggestions: focus stays in the search field, its arrow keys move the highlight */}
    <SearchBox bind:value={$q} debounce={0} inputRef={(el) => { input = el; }} />
    <OptionList keysFrom={() => input} options={$matches} check={false} empty="No command"
      onPick={(id) => props.run(id)} />
  </div>;
}
```

## Accessibility and keyboard

Give every list a `label`. In focus mode the list is one Tab stop; ↑ ↓ (and ← → in a grid, mirrored right to left),
Home, End, Page Up / Down move, Enter or Space chooses. In field mode the rows are not focusable: the field keeps
focus, its ↑ ↓ move the highlight and Enter picks, announced through `aria-activedescendant`. Group headings are
presentational, and the ticks are decorative (`aria-hidden`): the choice is said by `aria-checked` / `aria-selected`.

## Common mistakes

- Passing `value={$theme}` without `bind:` and without `onPick`: the list shows the choice but never writes it.
- Using `mode="menu"` for a setting: commands keep no state; use the default radio mode for "which one is on".
- Giving `keysFrom` an element that does not exist yet: pass `() => input` so it is read after the field is created.
- Putting OptionList in a form instead of RadioGroup: it has no `name` and no Field wiring.
