`IconPicker` lets a person choose an icon — for a menu item, a category, a shortcut, a dashboard tile. A small button
shows the chosen icon and its name; clicking it opens a panel with a search field, filter chips (arrows, files, media…)
and a grid of icons. Picking one closes the panel and gives you the icon's **name** (`"plus"`), a plain string you can
store in a database and turn back into the icon later with `ICONS[name]` from `march/icons/catalog`. Extra icon sets
(Lucide, Tabler, your own) can be offered too; they load only when someone opens them.

## When to use

- The user decides which icon something shows: **IconPicker**.
- You, the developer, pick an icon in code: import it from `march/icons`; no picker is needed.
- Choosing among a handful of fixed symbols (three status icons): **Segmented** or **RadioGroup** with `icon` options
  is quicker to scan.
- A colour instead of an icon: **ColorInput** or **Swatch**.

## How it works

The component runs once. By default it renders a `Dropdown` whose trigger is the current icon and its name; with
`inline` it renders the panel itself in the page. The panel holds a `SearchBox`, the filter `Chip`s and a grid of
`IconButton`s with `aria-pressed` on the chosen one.

- **Value.** `value` may be a signal (read and written: two-way), a plain value or an accessor (read only: you write it
  back in `onChange`), or left out (the picker keeps its own state). The name `null` means "no icon".
- **Search** matches the icon's export name, the same name split into words (`arrowLeft` → "arrow left") and the
  definition's own name, case-insensitively.
- **Filters.** `groups` (default `ICON_GROUPS`) are chips; several can be on, and an icon shows when it matches any.
- **Packs.** Each `IconPickerPack` (`{ id, label, count?, load }`) becomes a set chip above the grid. `load()` runs
  the first time the set is chosen (or when the value names it), once per page, shared by every picker. A value from a
  pack is `"id:name"` (`"lucide:arrow-left"`). Several sets can be on; the last one cannot be turned off. If `load()`
  fails, the grid says "Icons could not be loaded" instead of staying in the loading state, and that set is not retried
  on the page.
- **Paging.** The grid draws `pageSize` icons (240) and the next page when it is scrolled near its end, so sets with
  thousands of icons stay fast. A new search, filter or set starts again from the first page.

## Props

- `value` / `bind:value` — `string | null`, a signal, or an accessor; the chosen icon's name. `setValue` (what `bind:`
  passes) is called with the new name.
- `onChange` — `(name | null) => void`, called after every choice.
- `icons` — `{ [name]: IconDef }`, the base set (default: every built-in icon).
- `packs` — `IconPickerPack[]`, more sets loaded on demand.
- `setLabel` — name of the base set in the set chips (default `"March"`).
- `groups` — `IconGroup[]` or `false` (no chips); default `ICON_GROUPS`.
- `pageSize` — icons drawn per page (default `240`).
- `none` — `false` removes the "No icon" choice at the start of the grid (default shown).
- `inline` — `true` puts the panel in the page instead of behind a button.
- `label` — accessible name of the button and the panel (default "Icon"); the button reads "Icon: arrow left".
- `placeholder` — the search placeholder (default "Search icons").
- `size` — the button, `"sm"` (default) or `"md"`.
- `class` — on the button, or on the panel when `inline`.

## Events

`onChange(name)` after a pick (`null` for "No icon"). When `value` is a signal it is also written.

## Example

```tsx
import { IconPicker } from "march/ui";
import { Icon } from "march/icons";
import { ICONS } from "march/icons/catalog";

const packs = [{
  id: "lucide", label: "Lucide", count: 1500,
  // loaded the first time someone opens the Lucide chip
  load: () => import("march/icons/lucide").then((m) => Object.fromEntries(Object.values(m).map((d) => [d.name, d]))),
}];

function CategoryRow(props: { category: { name: string; icon: string | null }; save: (icon: string | null) => void }) {
  let $icon = props.category.icon;
  return <div class="row">
    {/* the stored name turns back into an icon (built-in set) */}
    {$icon && ICONS[$icon] ? <Icon of={ICONS[$icon]} /> : null}
    <span>{props.category.name}</span>
    <IconPicker bind:value={$icon} packs={packs} label="Category icon"
      onChange={(name) => props.save(name)} />
  </div>;
}
```

## Accessibility and keyboard

The button's accessible name includes the current icon ("Category icon: folder"). In the panel, Tab moves through the
search, the chips and the grid; each icon is a button named after the icon with `aria-pressed` on the chosen one; Enter
or Space picks it, closes the panel and returns focus to the button. Escape closes without a change. The count of
matching icons is announced politely while searching.

## Common mistakes

- Passing a plain `value={$icon}` and expecting the picker to write it back: a read-only `value` is only read; use
  `bind:value={$icon}` (or write it in `onChange`).
- Waiting for a pack that failed to load: the grid shows an error ("Icons could not be loaded") instead of loading
  forever, and the load is not retried until the page is reloaded.
- Storing the icon object instead of its name: the value is a string; look the icon up with `ICONS[name]`.
- Forgetting the prefix of a pack value: `"lucide:arrow-left"` comes from the Lucide pack, not from `ICONS`; draw it
  with `<Icon name={value} />` from `march/icons/packs` after `registerIconPack(…)`.
- Loading every pack eagerly in `load`: return a dynamic `import()` so a set's code downloads only when chosen.
