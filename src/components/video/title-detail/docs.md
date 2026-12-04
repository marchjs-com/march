# TitleDetail

The detail dialog of a streaming title. Give it the card that opened it as `from` and it grows out of that card (a
container transform on the motion engine: the panel is clipped to the card's box and opens to its own; `morphBack`
shrinks it into the card again on close, and only then does the Dialog go). Without `from` it enters like any Dialog.

Inside: a cinematic header (the cover, or the muted trailer, under a gradient that melts into the panel; the logo or
the name; Play, My List and Like), the facts line (match %, year, AgeBadge, seasons or run time, quality), the synopsis
with a side column (cast, genres, "this title is…"), then the sections: Episodes (EpisodeList), More like this
(TitleCards, no hover expand), Cast (Avatars) and About.

```tsx
let $item = null, $card = null
<TitleRow items={titles} onInfo={(x, el) => { $item = x; $card = el }} />
<TitleDetail open={!!$item} onClose={() => $item = null} title={$item} from={$card}
  seasons={seasons} similar={more} onPlay={(x, ep) => watch(x, ep)}
  onPickSimilar={(x, el) => { $item = x; $card = el }} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `open` | boolean | — | |
| `onClose` | `() => void` | — | Escape, the scrim, ×: set `open` false; it morphs back first |
| `title` | `VideoTitle & { cast?, creators?, trailer?, moods? }` | — | `cast`: `{ name, role?, image? }[]` |
| `from` | element | — | the card it grows out of and back into |
| `seasons` | `Season[]` | — | the Episodes section |
| `current` | id | — | the playing / next episode |
| `progress` | `(episode) => 0–1` | — | watched share per episode |
| `similar` | `VideoTitle[]` | — | More like this |
| `similarVariant` | poster, default | poster | |
| `sections` | `true`, `false` or `["episodes", "similar", "cast", "about"]` | all | |
| `actions` | `true`, `false` or `["play", "add", "like"]` | all | header buttons |
| `trailer` | boolean | `true` | the muted header trailer (not on reduced motion) |
| `side` | boolean | `true` | the side column |
| `inList` / `liked` | boolean | — | state of My List and Like |
| `onPlay` | `(title, episode?) => void` | — | Play, or an episode picked |
| `onAdd` / `onLike` | `(on, title) => void` | — | |
| `onPickSimilar` | `(title, cardEl) => void` | — | open its own detail from its card |
| `motion` | morph, scale, fade, `false` | morph | morph needs `from`; reduced motion: none |
| `labels` | `{ play, resume, add, remove, like, close, episodes, similar, cast, about(title), creators, genres, moods, rating, more, match(n) }` | `t` texts | |
| `class` | string | — | on the panel; parts: `m-tdetail-hero`, `m-tdetail-cover`, `m-tdetail-trailer`, `m-tdetail-shade`, `m-tdetail-close`, `m-tdetail-name`, `m-tdetail-logo`, `m-tdetail-play`, `m-tdetail-add`, `m-tdetail-like`, `m-tdetail-facts`, `m-tdetail-match`, `m-tdetail-synopsis`, `m-tdetail-side`, `m-tdetail-episodes`, `m-tdetail-similar`, `m-tdetail-cast`, `m-tdetail-about` |

## Accessibility

A modal Dialog named by the title: focus moves to Play, Tab stays inside, Escape and the × close it and focus returns
to the card. The content scrolls inside the panel. The header picture is decorative (the logo carries the title as its
alt text); the trailer is muted and never plays on reduced motion. RTL: the header gradient and the layout mirror.
