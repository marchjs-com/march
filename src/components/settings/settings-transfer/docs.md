# SettingsTransfer

Settings import and export. **Export** downloads the current settings as a pretty JSON file. **Import** takes a file
(dropped or chosen: FileUpload on `march/behaviors/dropzone`) or pasted text and checks it: is it JSON, is it an object,
which keys the app does not know (skipped and listed) and which values have the wrong type (against `schema`, or the
type of the current value). Then it shows what would change, one row per key: added, changed or removed, old → new,
each with a checkbox (added and changed start ticked, removals unticked: an import is often partial). **Apply
selected** hands the new settings to your hook, busy while it runs, then a short "3 settings applied" or its error.

The comparison is march/diff's structural JSON diff (`jsonTree`: key order ignored, nested objects by content).
`diffSettings(a, b)` and `checkSettings(data, current, schema)` are exported as pure helpers.

```tsx
import { SettingsTransfer, diffSettings } from "march/settings";

let $settings = { theme: "light", fontSize: 14, sounds: true, language: "tr" }
<SettingsTransfer value={$settings} fileName="hadi-settings.json"
  keyLabel={(k) => ({ theme: "Theme", fontSize: "Font size", sounds: "Sounds", language: "Language" })[k] ?? k}
  onApply={async (next) => { await api.saveSettings(next); $settings = next }} />

diffSettings({ theme: "light", font: 14 }, { theme: "dark", font: 14, sounds: false })
// [{ key: "theme", kind: "change", before: "light", after: "dark" }, { key: "sounds", kind: "add", after: false }]
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` | object / accessor | | the current settings: what Export writes, what an import is compared with |
| `onApply` | `(next, changes) => unknown` / `Promise` | | the new settings with the ticked changes, and those changes |
| `fileName` | string | `settings.json` | the exported file's name |
| `space` | number | `2` | indent of the exported JSON (0: one line) |
| `schema` | `{ key: "string" · "number" · "boolean" · "object" · "array" · (v) => boolean }` | the current values' types | the known keys and their types |
| `allowUnknown` | boolean | `false` | take keys the settings do not know (they show as added) |
| `wrap` / `unwrap` | `(values) => data` / `(data) => values` | | the file's own shape (`{ version, settings }`) |
| `onExport` | `(text, fileName) => unknown` | | called on Export; return `false` to skip the download |
| `source` | JSON text / object / accessor | | an import from elsewhere (a server backup, a scanned code), compared each time it changes |
| `onCompare` | `(changes) => void` | | a file was read and checked |
| `paste` | boolean | `true` | the paste box |
| `removals` | boolean | `true` | list keys the file lacks as "removed" (unticked) |
| `exportable` | boolean | `true` | the Export part |
| `keyLabel` | `(key) => string` | the key | a key's display name |
| `format` | `(key, value) => string` | short text | a value's display text in the comparison |
| `labels` | `{ export, exportButton, import, drop, paste, compare, notJson(reason), unknown(key), wrongType(key, expected, got), skipped(n), differences(n), selectAll, selected(n, total), added, changed, removed, same, apply(n), cancel, applied(n), failed(reason), … }` | translated | every text |
| `exportIcon` | icon · `false` | ↓ | the Export button's icon |
| `motion` | `rise` · `none` · `false` · `(row, index) => playback` | `rise` | how the comparison rows come in |
| `class` | | | |

## Accessibility

The whole is a `section` named "Import and export settings". The file chooser is a real button with a drop zone around
it (FileUpload: keyboard and screen readers choose a file the usual way). The paste box is named "Or paste the settings
JSON". A file that cannot be read is an `alert`; skipped keys are a status. The comparison is a group named "3
differences"; each row is a checkbox named by the key, followed by its kind and the old and new values as `<del>` and
`<ins>`, so they are read as removed and inserted text. "Select all" is a checkbox that shows the mixed state, and the
"2 of 3 selected" line is a polite live region. The old → new arrow is decorative and mirrored in RTL. With reduced
motion or `motion={false}` the rows appear without movement.

## Composed of

FileUpload (file, drop), Textarea (paste), Checkbox (per key and select all), Badge (added / changed / removed),
Button (export, compare, cancel, apply), Alert (problems, applied, failed), Empty (no differences).
