# TitleRow

A titled horizontal row of TitleCards, the building block of a browse screen. As many cards as fit the width (or a
fixed `perView`), a peek of the next card, previous / next buttons on hover that page by a full view (smooth,
scroll-snap), the page dashes at the top end, "Explore all", skeleton cards while loading and a staggered entrance
when the row first comes into view. Expanded cards are never clipped: the track keeps vertical room for them and
lets input through that room to the row below.

```tsx
<TitleRow heading="Continue watching" variant="continue" titles={$continue} onPlay={watch}
  inList={(id) => $mine.has(id)} onInfo={(item, el) => openDetail(item, el)} onSeeAll={() => navigate("/continue")} />
```

Carousel is not used underneath: it pages one slide at a time with up to four fixed slides and clips vertically. The
row is a scroll-snap track with the same parts (IconButton, PageDots).

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `heading` | string | — | the heading and the accessible name |
| `level` | 2, 3, 4 | 2 | heading level |
| `titles` | `VideoTitle[]` | — | |
| `variant` | default, continue, top10, poster | default | top10 numbers the cards 1… |
| `perView` | `"auto"` or number | auto | auto: from the width |
| `peek` | boolean | `true` | a part of the next card |
| `arrows` | boolean | `true` | previous / next (hover and focus) |
| `pager` | boolean | `true` | page dashes at the top end |
| `seeAll`, `onSeeAll` | boolean, handler | shown with onSeeAll | "Explore all" |
| `loading` | boolean | — | skeleton cards |
| `onPlay`, `onInfo`, `onAdd`, `onLike` | handlers | — | passed to every card |
| `inList(id)`, `liked(id)` | functions | — | per card |
| `card` | TitleCard props | — | for every card (preview, actions, tags, expand, motion, labels…) |
| `motion` | stagger, `false` | stagger | reduced motion: none |
| `labels` | `{ previous, next, seeAll, loading, page(n, count) }` | `t` texts | |
| `class` | class | — | parts: `m-trow-head`, `m-trow-heading`, `m-trow-all`, `m-trow-pager`, `m-trow-viewport`, `m-trow-track`, `m-trow-item`, `m-trow-arrow` |

## Accessibility

A `section` named by its heading; the track is a list with one tab stop: arrows move between cards (mirrored in RTL),
Home / End jump to the ends, the focused card scrolls into view and opens. The page dashes are an image named
"Page 2 of 4"; the previous / next buttons are real buttons, disabled at the ends. While loading the row is
`aria-busy`.
