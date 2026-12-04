# TitleSearch

The search screen of a streaming app. While the box is empty the "Top searches" chips wait under it; typing fills a
grid of TitleCards that pop in, fade out and glide into their new places (FLIP on the motion engine, loaded when the
grid mounts). Local `titles` are ranked by March's shared fuzzy ranking (Turkish İ/ı folding, prefixes, typos); for a
server give `search(q, signal)` instead: it runs after the debounce and the older request is aborted. Genre chips
narrow the results by a title's `tags`. No results: an Empty with the query and the suggestions. The count is said
politely.

```tsx
<TitleSearch titles={catalog} bind:value={$q} suggestions={["Space", "Heist", "Anime"]}
  genres={["Drama", "Comedy", "Sci-fi"]} onInfo={(title, card) => open(title, card)} onPlay={watch} />

<TitleSearch search={(q, signal) => fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal }).then((r) => r.json())} minChars={2} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `titles` | `VideoTitle[]` | — | ranked locally |
| `search` | `(q, signal) => Promise<VideoTitle[]>` | — | remote; debounced, older aborted |
| `value` | string (`bind:value`) | own state | the query |
| `placeholder` | string | "Titles, people, genres" | |
| `debounce` | ms | `250` | |
| `minChars` | number | `1` | |
| `suggestions` | string[] | — | "Top searches" chips (also in the empty state) |
| `genres` | string[] | — | filter chips; `genre` / `bind:genre` the chosen one |
| `variant` | default, poster | default | the cards in the grid |
| `expand` | boolean | `true` | cards grow on hover / focus |
| `count` | boolean | `true` | the visible count line (`false`: still read aloud) |
| `limit` | number | `60` | |
| `onPick` / `onInfo` | `(title, cardEl) => void` | — | a card pressed / its More info |
| `onPlay` | `(title) => void` | — | |
| `onAdd` / `onLike` | `(on, title) => void` | — | |
| `motion` | pop, fade, rise, `false` | pop | the grid's enter; exit and moves follow; reduced motion: none |
| `labels` | `{ placeholder, top, genres, all, loading, results, noResults(q), count(n), tryThese }` | `t` texts | |
| `class` | class | — | parts: `m-tsearch-box`, `m-tsearch-genres`, `m-tsearch-top`, `m-tsearch-grid`, `m-tsearch-item`, `m-tsearch-empty`, `m-tsearch-loading`, `m-tsearch-count` |

## Accessibility

The box is a `role="search"` field (Escape clears it). Genre chips are toggle buttons (`aria-pressed`); the grid is a
labelled list of TitleCards (each a focusable group: Enter opens it, P plays). One polite live region says "12 titles"
or "No results for …" after each search; the root is `aria-busy` while a remote search runs.
