# SearchResults

The results part of a search page: the search field, type tabs with counts, saved searches, a count line ("128
results (0.32 s)"), "Did you mean …?", the results with the query's words marked in titles and snippets, a loading
skeleton, an empty state with your tips, groups and "Load more". The search is yours: `onSearch` gets the query
(debounced while typing, at once on Enter, a suggestion or a saved search) and you give back `results`, `loading` and
`total`. The suggestion is given (`suggestion`) or worked out from known words (`vocabulary`, edit distance with case,
accents and the Turkish dotted / dotless i folded). Marks use the same folding: "istanbul" marks "İstanbul".

```tsx
import { SearchResults } from "march/workspace";

let $q = "", $hits = [], $busy = false
<SearchResults bind:query={$q} results={$hits} loading={$busy} took={$ms} vocabulary={TITLES}
  onSearch={async (q) => { $busy = true; $hits = await api.search(q); $busy = false }}
  types={[{ value: "doc", label: "Belgeler", count: 12 }, { value: "person", label: "Kişiler", count: 3 }]}
  saved={$saved} onSave={(q) => $saved = [...$saved, q]} onRemoveSaved={(q) => $saved = $saved.filter((s) => s !== q)}
  tips={<p>Daha az kelimeyle ya da başka yazımla deneyin.</p>} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `query` / `bind:query` | `string` | `""` | the query |
| `onSearch` | `(query) => void` | | search now |
| `results` | `{ id, title, snippet, href, meta, icon, type, group }[]` | `[]` | the results |
| `loading`, `total`, `took` | `boolean`, `number`, ms | | skeleton; the count line (total defaults to the results' length) |
| `types`, `type` / `bind:type` | `{ value, label, count }[]`, `string` | | type tabs (FilterChipBar) with "All" first; unbound, results are filtered here by `type` |
| `grouped` | `boolean` | `false` | headers by each result's `group` |
| `suggestion`, `vocabulary`, `onSuggest` | `string`, `string[]`, `(q) => void` | | "Did you mean"; default action: search the suggestion |
| `saved`, `onSave`, `onRemoveSaved` | `string[]`, `(q) => void` | | saved-search chips and the "Save search" button |
| `hasMore`, `onMore` | `boolean`, `() => void` | | "Load more" |
| `onOpen` | `(result) => void` | | a result without `href` was opened |
| `row` | `(result, query) => node` | | your own row |
| `highlight` | `boolean` · `(text, query) => nodes` | `true` | marking the query's words |
| `searchBox` | `boolean` | `true` | the field at the top |
| `tips` | node | | under the empty state's title |
| `labels` | `{ region, count(n, ms), didYouMean, empty(q), save, saved, more, placeholder, types, all }` | translated | every text |
| `motion` | `boolean` | `true` | results slide in one after another |
| `class` | | | |

Helpers: `highlight(text, query)` returns strings and `<mark class="m-search-hit">` nodes; `didYouMean(query, words)`
returns the corrected query or `null`.

## Accessibility

The field is a SearchBox (Escape clears it). ArrowDown in the field moves into the results, which are one `region`
named "Search results" with one Tab stop (the arrow keys walk the rows). The count line is a polite live region, so a
screen reader hears "128 results" when a search ends. Marks are `<mark>` elements, which readers can announce. Saved
searches are a named group of chips; the type tabs are a toolbar of pressed buttons (FilterChipBar). While loading, the
skeleton is `aria-busy` and named "Loading results". With reduced motion or `motion={false}` nothing slides.

## Composed of

SearchBox, ListRow (results), Chip (saved searches), Button (save, suggestion, load more), Skeleton, Empty,
FilterChipBar (type tabs), the roving-focus behavior and `play` on the motion engine.
