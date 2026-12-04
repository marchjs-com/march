# StreamPlayer

The streaming-service player of a series or a film. It is a `VideoPlayer` (march/player) with a cinematic chrome and
the streaming parts of this family placed on it:

- a top bar over a soft scrim: back, the series name over "S1 · E2 Episode title", the age rating (AgeBadge) for the
  first seconds of an episode;
- **Skip intro / recap** while the time is inside a skippable range (SkipButton; the ranges also show on the Seekbar);
- **Up next** in the credits (UpNext): the picture shrinks to the start corner and the next episode counts down;
- **Are you still watching?** after a run of episodes autoplayed without a touch (StillWatching, pauses the player);
- **Resume from 12:34 / Start over** when the viewer stopped in the middle (ResumePrompt);
- the liquid buffering veil (BufferingVeil) instead of the spinner;
- in the bar: an **Episodes** panel (EpisodeList with a season picker), an **Audio and subtitles** panel (TrackPanel,
  which replaces the captions menu and keeps the viewer's caption look of march/captions), the quality menu
  (QualityMenu, when the item has several sources) and cast (CastButton, where the browser can).

The sound fades in at the first play of each item (the player's volume layer on the motion clock). Double tap ±10 s,
swipe to scrub, hold for 2×, Space / K, J / L, arrows, M, F and C come from VideoPlayer.

```tsx
<StreamPlayer title="Kuzey" seasons={[{ id: 1, title: "Sezon 1", items: [
    { id: "e1", title: "Fener", subtitle: "S1 · B1", src: "/e1.webm", image: "/e1.jpg", duration: 2580, rating: "13+",
      skip: [{ start: 12, end: 74, kind: "intro" }], credits: 2520, tracks: [{ lang: "tr", label: "Türkçe", src: "/e1.tr.vtt" }] },
    { id: "e2", title: "Mektup", subtitle: "S1 · B2", src: "/e2.webm", image: "/e2.jpg", duration: 2490 },
  ] }]}
  resume={(it) => saved[it.id]} onProgress={(it, s) => (saved[it.id] = s)} onBack={() => history.back()} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `items` / `seasons` | `StreamItem[]` / `{ id, title, items }[]` | — | play order (seasons run one after the other); a StreamItem is an EpisodeList `Episode` plus `src`, `poster`, `subtitle`, `skip`, `credits`, `tracks`, `chapters`, `thumbnails`, `audio`, `subtitles`, `sources`, `rating`, `descriptors` |
| `current` | id | the first | the item playing; `onItemChange(item)` on every start |
| `title` | string | — | series / film name (top bar, region, StillWatching) |
| `onBack` | `() => void` | — | shows the back button |
| `resume` | `(item) => seconds` | — | over 10 s, ResumePrompt asks first |
| `progress` | `(item) => 0–1` | — | watched bars in the episodes panel |
| `onProgress` | `(item, seconds) => void` | — | every 5 s while playing and at a pause |
| `upNextSeconds` | number | `10` | Up next countdown |
| `autoplayNext` | boolean | `true` | next at the end of the countdown / the video |
| `stillWatchingAfter` | number | `3` | autoplayed items in a row before asking; `0` never; a press or a key resets it |
| `onExit` / `onEnded` | `() => void` | `onBack` / — | Exit in StillWatching; the last item ended |
| `autoplay` | boolean | `false` | start at once |
| `parts` | `{ top, rating, skip, upNext, shrink, stillWatching, resume, buffering, episodes, tracks, quality, cast }` | all `true` | turn a part off |
| `player` | VideoPlayer props | — | anything else for the VideoPlayer (`keys`, `gestures`, `idleMs`, `aspect`, `controls`, own `player`…) |
| `onReady` | `(handle) => void` | — | the VideoPlayer handle |
| `labels` | `{ back, episodes, tracks, nowPlaying(title), region }` | `t` texts | every text of its own (the parts take theirs through `player.labels` and their defaults) |
| `motion` | boolean | `true` | `false` (or reduced motion): no fades, no shrink, no volume fade-in |
| `class` | class | — | parts: `m-sp-top`, `m-sp-back`, `m-sp-series`, `m-sp-episode`, `m-sp-rating`, `m-sp-upnext`, `m-sp-episodes-btn`, `m-sp-tracks-btn`, `m-sp-panel`, `m-sp-episodes`, `m-sp-tracks`, `m-sp-status`; state: `is-credits` |

## Accessibility

The VideoPlayer region (named by `title`) with its labelled controls and keys. The episodes and tracks buttons are
toggle buttons (`aria-pressed`); their panel closes with Esc. A polite status says "Now playing: …" when an item starts.
Up next, Resume and Still watching are real buttons with focus placed on the main choice; their countdowns never rush a
keyboard user (focus inside holds Up next). Every gesture has a button or a key. Reduced motion or `motion={false}`:
no fades, no shrink, no volume fade. RTL: the top bar, the shrink corner and the panels mirror.
