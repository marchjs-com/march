# SettingsPage

A searchable settings screen drawn from data. Sections (icon, title, a line of description) are listed in a nav that
follows the scroll: a sticky side column on a wide page, tabs on top when it is narrower, a select on a phone
(`nav="auto"`). Each row has a label, a description and search keywords, and a built-in control (`toggle`, `choice`,
`text`, `number`, `select`) or your own (`control`). The search filters rows across every section with the words
marked, and says so when nothing matches, with a button that clears it. A deep link (`focus={key}` or
`api.focus(key)`) scrolls to a setting, flashes it and puts the focus in its control. Rows whose value differs from
their default get a reset button (FieldReset, its tip names the default); rows that differ from the saved values are
marked, and so is their section in the nav. `bind:value` holds one object of all settings.

```tsx
import { SettingsPage, UnsavedChangesBar, diffSettings } from "march/settings";

const sections = [
  { id: "look", title: "Appearance", icon: "lucide:palette", rows: [
    { key: "theme", label: "Theme", kind: "choice", options: [{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }], default: "light", keywords: "night mode" },
    { key: "fontSize", label: "Font size", kind: "number", min: 12, max: 22, unit: "px", default: 15 },
  ] },
  { id: "alerts", title: "Notifications", icon: "lucide:bell", rows: [
    { key: "email", label: "E-mail digest", description: "A summary every morning", default: true },
    { key: "digestHour", label: "Send at", kind: "select", options: ["07:00", "08:00", "09:00"], default: "08:00", hidden: (v) => !v.email },
  ] },
]
let $saved = {}
let $settings = {}
<SettingsPage sections={sections} bind:value={$settings} saved={$saved} focus={params.setting}
  footer={<UnsavedChangesBar count={diffSettings($saved, $settings).length} onSave={() => $saved = { ...$settings }} onDiscard={() => $settings = { ...$saved }} />} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `sections` | `SettingsSection[]` / accessor | | `{ id, title, icon?, description?, rows }` |
| `value` / `bind:value` | object / signal | `{}` | all settings in one object; a key without a value shows its row's `default` |
| `saved` | object / accessor | the value at start | what the changed marks compare with |
| `focus` | key / accessor | | a deep link: scroll to the setting, flash it, focus its control |
| `search` | boolean | `true` | the search field |
| `onSearch` | `(query) => void` | | the search text as it changes |
| `nav` | `auto` · `side` · `tabs` · `select` · `false` | `auto` | the section nav (auto: by the page's width) |
| `height` | CSS length | | the page's own scroll area; default: the page scrolls with the document |
| `offset` | px | 64 / 12 | room above a section scrolled to (a sticky header) |
| `resetButtons` | boolean | `true` | a FieldReset per row that has a `default` |
| `undo` | boolean | `false` | a reset offers Undo in a toast |
| `changeMarks` | boolean | `true` | the dot of a changed row and of its section's tab |
| `header`, `footer` | node | | content above the search; content after the last section (inside the scroll area) |
| `api` | `(api) => void` | | `focus(key)`, `section(id)`, `search(q)`, `changes()`, `reset(key)`, `resetAll()` |
| `resetIcon` | icon | ↺ | the reset buttons' icon |
| `motion` | `flash` · `none` · `false` · `(row) => playback` | `flash` | how a deep-linked row draws the eye; false also stops smooth scrolling and the reset spin |
| `labels` | `{ page, search, nav, noResults(q), noResultsHint, clear, results(n), changed, sectionChanged, reset }` | translated | every text (`reset`: FieldReset's labels) |
| `class` | | | |

A row (`SettingRow`): `key`, `label`, `description?`, `keywords?`, `kind?` (default `toggle` for a boolean default,
`number` for a number, else `text`), `control?(p)` (gets `value()`, `setValue`, `id`, `labelledby`, `describedby`,
`disabled()`, `row`), `options?`, `min?`, `max?`, `step?`, `unit?`, `placeholder?`, `default?`, `disabled?`,
`hidden?(values)`.

## Accessibility

The page is a `section` named "Settings"; each settings section is a `section` labelled by its `h2` title. The nav is a
`nav` named "Settings sections" holding a tab strip (one Tab stop, arrow keys, the section being read is selected), or a
select on a narrow page. Every control is named by its row's label (`aria-labelledby`) and described by its description
(`aria-describedby`); your own `control` gets those ids. The number of settings found is a polite live region. A deep
link moves the focus into the setting's control. A changed row's dot is named "changed". With reduced motion or
`motion={false}` sections are reached without smooth scrolling and a deep link outlines the row instead of flashing it.

## Composed of

SearchBox (search), Tabs (its TabList: side and top nav), Select (narrow nav and `select` rows), Toggle, Segmented, TextInput,
NumberInput (built-in controls), FieldReset (reset to default), StatusDot (changed mark), Empty and Button (no results,
clear).
