# TitleCard

One title of a streaming browse row. At rest it is a cover (16:9, or the 2:3 poster for `poster` and `top10`) with the
title logo or name, an optional watched bar and, in the top 10, a big outlined rank numeral beside the poster.
Hovered for a moment (an intent delay, 400 ms) or focused from the keyboard it grows on the motion engine (transform
only, above its neighbours; a card at the edge of its row grows inward, so it is never cut off), plays the title's
silent preview (an Overlay video: muted, looping, never with reduced motion or save-data) and reveals a panel with
round Play / Add to list / Like / More info buttons, the match, the age rating (AgeBadge), the run time or seasons,
the quality and the genres joined by dots.

```tsx
<TitleCard title={item} variant="continue" inList={$mine.has(item.id)} onPlay={watch}
  onAdd={(on) => toggleMine(item.id, on)} onInfo={(item, el) => openDetail(item, el)} />
```

`onInfo` receives the card element, so a detail dialog can grow out of it (shared element). Use it inside a
`TitleRow`, or alone in any grid.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `title` | `VideoTitle` | — | `{ id, title, image, poster?, logo?, preview?, rating?, duration?, seasons?, year?, tags?, quality?, progress?, synopsis?, match? }` |
| `variant` | default, continue, top10, poster | default | continue: watched bar; top10: rank numeral + poster; poster: 2:3 |
| `rank` | number | — | the top-10 numeral |
| `expand` | boolean | `true` | false: a plain card, no growth, no panel |
| `preview` | boolean | `true` | the silent preview while open |
| `delay` | ms | 400 | hover intent before it opens |
| `actions` | boolean or list of play, add, like, info | `true` | the round buttons |
| `tags` | boolean or list of rating, length, quality, match, genres | `true` | the panel's tags |
| `caption` | boolean | `true` | logo / name over the cover |
| `progress` | boolean | `true` | the watched bar when the title has progress |
| `inList`, `liked` | boolean | — | the add button's check, the heart |
| `locked` | boolean | — | blurred, a lock, no buttons, no preview |
| `onPlay`, `onAdd(on)`, `onLike(on)`, `onInfo(title, el)`, `onOpenChange(open)` | handlers | — | |
| `motion` | grow, lift, `false` | grow | grow: scale 1.35; lift: a small rise; reduced motion: no movement |
| `labels` | `{ play, add, remove, like, info, locked, watched(pct), duration(s), seasons(n), match(n), rank(n) }` | `t` texts | |
| `class` | class | — | parts: `m-tcard-box`, `m-tcard-media`, `m-tcard-cover`, `m-tcard-preview`, `m-tcard-caption`, `m-tcard-progress`, `m-tcard-rank`, `m-tcard-panel`, `m-tcard-actions`, `m-tcard-tags`, `m-tcard-genres`, `m-tcard-lock` |

## Accessibility

The whole card is one focusable item (`role="group"`) named by the title and its tags ("Night Harbour, 13+, 1 h 52 min,
4K, Thriller"); in a TitleRow the arrows move between cards (one tab stop). Keyboard focus opens it at once and Tab
reaches its buttons; Enter opens More info, P plays, Escape closes it. The closed panel is inert. Add to list is a
toggle (`aria-pressed`). The growth respects reduced motion; RTL: the edge cards grow inward from the side they touch.
