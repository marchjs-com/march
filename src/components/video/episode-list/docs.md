# EpisodeList

The episode list of a series, or the lesson list of a course. Seasons get a picker on top (ChoicePicker: a segmented
row for up to six seasons, a combobox for more); every item is a row of a listbox with a 16:9 thumbnail, its number,
the title, the run time and a short synopsis, a thin line for the watched part and a tick once it is finished. The
playing item says "Now playing" with a small equalizer. Rows come in with a short stagger and a season switch slides
from the side the season lies on (motion engine; `motion={false}` or reduced motion: no movement).

```tsx
<EpisodeList seasons={show.seasons} bind:season={$season} current={$playing}
  progress={(e) => watched[e.id]} completed={(e) => done.has(e.id)} onPick={(e) => player.load(e.src)} />
<EpisodeList items={course.lessons} mode="lessons" current={$lesson} completed={(l) => done.has(l.id)} onPick={open} />
```

Inside a `StreamPlayer` it is the episodes panel (`inverse` for light text on the dark panel); on a page it is the list
under a title. An item: `{ id, title, number?, image?, duration? (s), description?, locked? }`.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `seasons` | `{ id, title, items }[]` | — | with a season picker |
| `items` | `Episode[]` | — | one flat list instead |
| `season` | id (`bind:season`, signal) | the first | the shown season; `onSeasonChange(id)` |
| `current` | id | — | the playing item: "Now playing" + equalizer |
| `progress` | `(item) => 0–1` | — | the watched line |
| `completed` | `(item) => boolean` | — | the tick (CheckMark) |
| `mode` | episodes, lessons | episodes | lessons: number circle → tick, compact |
| `layout` | rows, compact | rows | rows: thumbnail and synopsis |
| `thumbnails` · `synopsis` · `duration` · `picker` · `nowPlaying` | boolean | `true` | turn each part off |
| `inverse` | boolean | `false` | light text on a dark player panel |
| `onPick` | `(item) => void` | — | click, Enter, Space (not on a locked item) |
| `labels` | `{ season, nowPlaying, minutes(m), episode(n), completed, locked, watched(p), list }` | `t` texts | |
| `motion` | stagger, `false` | stagger | rows in, season slide, equalizer |
| `class` | class | — | parts: `m-epl-seasons`, `m-epl-list`, `m-epl-row`, `m-epl-thumb`, `m-epl-pic`, `m-epl-watched`, `m-epl-num`, `m-epl-circle`, `m-epl-title`, `m-epl-synopsis`, `m-epl-time`, `m-epl-now`, `m-epl-eq`, `m-epl-done`, `m-epl-lock` |

## Accessibility

The rows are options of a listbox named "Episodes, Season 1" ("Lessons" in lessons mode): one Tab stop, ↑ ↓ Home End
move, Enter or Space picks. The playing item is the selected option; each row says "Episode 3: Title" (the number is
read in words, the visual "3." is hidden), "Completed", "Locked" (`aria-disabled`) and the watched line is a named
progress bar ("40% watched"). The equalizer is decorative. RTL: the active tint and the season slide mirror.
