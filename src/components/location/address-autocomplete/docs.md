# AddressAutocomplete

An address search field on a Combobox. The search is **your** service, given as a hook:
`search(query, { signal }) => Promise<AddressSuggestion[]>`; March ships no geocoder and makes no request itself. The
typing is debounced, a request that a newer query replaced is aborted through its `signal`, a busy ring shows while
waiting, the typed text is marked inside each suggestion (Turkish-aware: "kadi" marks "Kadı" in "Kadıköy") and, while
the field is empty, the recent picks come first.

```tsx
<AddressAutocomplete bind:value={$place} search={(q, { signal }) => geo.search(q, { signal })}
  onPick={(s) => map.flyTo([s.lng, s.lat])} />
```

A suggestion is `{ id?, title, subtitle?, lng?, lat?, raw? }`; the value is the picked suggestion (or `null`).
`highlightText(text, query)` and `addressKey(s)` are exported too.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `search` | `(query, { signal }) => AddressSuggestion[] \| Promise<…>` | — (required) | your address service |
| `value` / `bind:value` | `AddressSuggestion \| null` | `null` | |
| `onPick` | `(suggestion) => void` | — | after a pick |
| `onChange` | `(suggestion \| null) => void` | — | every change (cleared → `null`) |
| `debounce` | ms | `300` | |
| `minChars` | number | `2` | characters before the service is asked |
| `limit` | number | `8` | most suggestions shown |
| `placeholder` | string | "Search for an address" | |
| `recent` | `true \| false \| AddressSuggestion[]` | `true` | in-memory recent picks, off, or your starting list |
| `recentLimit` | number | `5` | |
| `highlight` | boolean | `true` | mark the typed text |
| `labels` | `{ searching?, typeToSearch?, noResults?, searchFailed?(m), recent? }` | built-in texts ("No addresses found", "Recent"…) | |
| `icon`, `recentIcon` | glyph, node, `false` | map pin, history | the field's and the recent rows' icon |
| `renderSuggestion` | `(s, { query, recent }) => node` | title + subtitle | your own row |
| `motion` | `"rise" \| "fade" \| "pop" \| "slide" \| { frames, duration, stagger } \| false` | `"rise"` | how suggestions enter |
| `id`, `name`, `class`, `disabled`, `readonly`, `required`, `invalid`, `describedby`, `labelledby`, `aria-label`, `onFocus`, `onBlur` | | — | the props every control takes |

## Accessibility

The WAI-ARIA combobox pattern of Combobox: focus stays in the input, ↑/↓ move through the suggestions
(`aria-activedescendant`), Enter picks, Escape closes. Loading, empty and error states are `role="status"`; the field is
`aria-busy` while the service is asked. The pin, the row icons and the busy ring are decorative (`aria-hidden`).

## Motion

The suggestions rise in one after another (6px, 260ms `expo`, 28ms apart) and the pin hops when a place is picked, on
`play()`: global speed, pause and reduced motion apply. Choose a preset, give `{ frames, duration, stagger }`, or
`motion={false}`.

## Composed of

Combobox (input, list, debounce, keyboard) and Spinner (the busy ring).
