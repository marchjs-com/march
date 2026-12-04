# TrRegionPicker

Türkiye's İl → İlçe → Mahalle as three chained Comboboxes. Picking a province resets and enables the district, picking
a district the neighbourhood. Search is Turkish-aware (İ/ı, case and accents are folded: "izmir", "IZMIR" and "ızm" all
find İzmir) and a province is found by its plate code too ("06" → Ankara). The 81 provinces ship with the component; the
973 districts (official names, 2024) load with `import()` the first time a province is picked. Neighbourhoods are far
too many to ship: give `loadNeighbourhoods` (your service), or the third level takes typed text.

```tsx
<TrRegionPicker bind:value={$region} />                       // { il: "İzmir", ilce: "Konak", mahalle: null }
<TrRegionPicker bind:value={$r} loadNeighbourhoods={(il, ilce) => api.mahalleler(il, ilce)} layout="compact" required />
```

Pure helpers (no component needed): `provinces()` (the 81, Turkish alphabetical, `{ name, plate }`),
`districtsOf(il)` (async, the ilçe list), `plateOf(il)` (`"İstanbul"` → 34), `provinceByPlate("06")` (→ `"Ankara"`),
`plateText(6)` (→ `"06"`) and `PROVINCE_NAMES` (index = plate − 1).

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` / `bind:value` | `{ il, ilce, mahalle }` (names or `null`) | all `null` | |
| `onChange` | `(region) => void` | — | every change |
| `onPick` | `(level, region) => void` | — | after a level is picked |
| `levels` | `2 \| 3` | `3` with `loadNeighbourhoods`, else `2` | |
| `labels` | `{ il?, ilce?, mahalle?, loading?, noResults?, searching?, typeToSearch?, searchFailed? }` | "Province", "District", "Neighbourhood", "Loading…" | level labels and list texts |
| `placeholders` | `{ il?, ilce?, mahalle? }` | "Choose a province", "Choose a district", "Choose a neighbourhood" ("Type the neighbourhood" without a loader) | |
| `layout` | `"row" \| "column" \| "compact"` | `"row"` | compact: one joined field, the labels become `aria-label`s |
| `reveal` | boolean | `false` | hide a level until the one before is picked |
| `showPlate` | boolean | `true` | plate code beside each province |
| `loadDistricts` | `(il, plate) => string[] \| Promise<string[]>` | built-in data | your own district source |
| `loadNeighbourhoods` | `(il, ilce) => string[] \| Promise<string[]>` | — | the mahalle list |
| `motion` | `"rise" \| "fade" \| "pop" \| "slide" \| { frames, duration, easing } \| false` | `"rise"` | how a level enters when it becomes usable |
| `id`, `name`, `class`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `onFocus`, `onBlur` | | — | `id` → `<id>-il`, `<id>-ilce`, `<id>-mahalle`; `name` → `<name>.il` … |

## Accessibility

A `role="group"` of WAI-ARIA comboboxes (Combobox: focus stays in the input, the active option through
`aria-activedescendant`). Each level has a visible `<label>` (or an `aria-label` in the compact layout); a level waiting
for its list is `aria-busy` and disabled until it is usable. Keyboard: type to filter, ↑/↓ move, Enter picks, Escape
closes, Tab goes to the next level.

## Motion

When a level becomes usable (its parent picked and its list loaded) it lifts in (`"rise"`: 8px and the dimmed look, 380ms
`expo`) on `play()`: global speed, pause and reduced motion apply. Pick a preset, give your own `{ frames, duration,
easing }`, or `motion={false}`.

## Composed of

Combobox (each level) and Field (label and required mark).
