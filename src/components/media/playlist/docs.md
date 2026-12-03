# Playlist

The queue of a music or podcast player. Each row shows the cover, title, artist and length; the playing row has
moving equalizer bars and a thin progress line with the A-B loop markers. Drag a row by its grip (or press Alt+↑ / ↓)
to reorder, swipe it away on touch or press Delete to remove it (an Undo toast follows). The header holds shuffle,
repeat off / all / one, the A-B loop, spaced repeat (each item or each caption line n×), a sleep timer, crossfade and
gapless. Rows are split into "Up next" and a collapsed "Played" section; long sections are virtualized.

```tsx
import { mediaPlayer, queue } from "march/av";
const player = mediaPlayer();                              // <audio ref={player.attach} />
const q = queue([{ src: "/media/track-a.wav", title: "Sabah", artist: "Deniz", cover: "/media/cover-1.jpg", duration: 42 }, …]);
<Playlist queue={q} player={player} />
<Playlist bind:items={$lessons} bind:index={$i} repeatEach={3} controls={["repeat", "spaced"]} />
<Playlist queue={q} player={player} crossfade={6} curve="s-curve" row={(it, ctx) => <MyRow item={it} playing={ctx.playing()} />} />
```

With a `queue` and a `player` the playlist connects them (`connectQueue`; `gapless` / `crossfade` from
`march/av/playback`, loaded when turned on): an ended item moves to the next, repeat one restarts it. Pass
`connect={false}` when something else (AudioPlayer) already connects them. Without a queue it is a plain list:
`bind:items` receives reorders and removals, `bind:index` the row played; `shuffle` and `repeat` are then only state
(`bind:shuffle`, `bind:repeat`).

Spaced repeat: `repeatEach={3}` plays each item three times (the player goes back to the start near the end). With
`cues` (captions or lyrics from `march/captions`) the menu also offers "each line n×": `repeatCount` runs
`repeatEach(player, cues, n)` from `march/av`, with `repeatGap` seconds of pause between repeats.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `queue` | `Queue` | — | the queue to show and drive (`march/av` `queue()`) |
| `player` | `MediaPlayer` | — | progress line, equalizer, A-B, sleep timer, crossfade, gapless, play on Enter |
| `items` / `bind:items` | `MediaItem[]` / accessor | — | a plain list instead of a queue |
| `index` / `bind:index` | number | `-1` | the playing item of a plain list |
| `playing` | boolean / accessor | — | plain list without a player: the equalizer moves |
| `shuffle`, `repeat` | boolean, `off` `all` `one` | queue's | state of a plain list (`bind:`) |
| `crossfade` / `bind:crossfade` | seconds | `0` | crossfade length (needs a queue and a `mediaPlayer()`) |
| `curve` / `bind:curve` | `linear` `equal-power` `s-curve` `exp` | `equal-power` | shape of the crossfade |
| `gapless` / `bind:gapless` | boolean | `false` | gapless playback; crossfade wins when both are on |
| `repeatEach` / `bind:repeatEach` | number | `1` | each item plays n times |
| `cues` | `Cue[]` / accessor | — | lines for "each line n×" |
| `repeatCount` / `bind:repeatCount` | number | `1` | each cue line plays n times (`repeatEach` of march/av) |
| `repeatGap` | seconds | `0` | pause between line repeats |
| `repeatOptions` | `number[]` | `[2, 3, 5]` | spaced repeat menu |
| `sleepOptions` | `number[]` (minutes) | `[5, 15, 30, 60]` | sleep timer menu ("end of track" is always there) |
| `crossfadeOptions` | `number[]` (seconds) | `[0, 3, 6, 12]` | crossfade menu |
| `connect` | boolean | `true` | connect the queue to the player |
| `controls` | `true` / `false` / list | every one that can work | `shuffle` `repeat` `ab` `spaced` `sleep` `crossfade` `gapless`; `ab` and `spaced` need a player, `sleep` a `mediaPlayer()`, `crossfade` and `gapless` also a queue they connect |
| `sections` | boolean | `true` | "Up next" and a collapsed "Played" section |
| `playedOpen` | boolean | `false` | the Played section starts open |
| `virtualize` | number / `false` | `200` | a section longer than this is a VirtualList |
| `estimate` | px | `60` | row height guess of a virtualized section |
| `follow` | boolean | `true` | scroll the current row into view when it changes |
| `undo` | boolean | `true` | the Undo toast after a removal |
| `header` | `false` / node / `(api) => node` | title, summary, controls | the whole header |
| `actions` | node | — | extra controls at the end of the header |
| `title` | string / `false` | "Queue" (translated) | |
| `summary` | `false` / `(count, seconds) => node` | "12 items · 48:10" | |
| `row` | `(item, ctx) => node` | ListRow | own row content; `ctx`: `index()`, `current()`, `playing()`, `play()`, `remove()` (drag, keys, swipe and the progress line stay) |
| `cover` | boolean / `(item) => node` | Avatar (cover or initials) | the thumb |
| `equalizer` | boolean / node | bars | on the playing row's thumb |
| `progress` | boolean | `true` | the progress line of the playing row |
| `tools` | boolean / `("drag" \| "remove")[]` | both | the RowTools of a row |
| `swipe` | boolean | `true` | swipe a row away on touch / pen |
| `empty` | node / `false` | Empty "Nothing in the queue" | |
| `labels` | `PlaylistLabels` | translated | every text: `title upNext played empty shuffle repeatOff repeatAll repeatOne abA abB abClear spaced eachItem eachLine off sleep endOfTrack sleepOff crossfade gapless undo playing`, and `removed(title)`, `moved(title, pos, count)`, `remove(title)`, `count(n)` |
| `icons` | `{ shuffle, repeat, spaced, sleep, crossfade, gapless, swipe }` | built in | each an icon, a node, `() => node` or `false` |
| `motion` | boolean | `true` | `false`: no reorder slide, no moving bars, no icon turns (reduced motion: the same) |
| `onPlay` | `(item, index) => void` | — | a row was played |
| `onRemove` | `(item, index) => void` | — | |
| `onReorder` | `(from, to) => void` | — | indexes into items |
| `onReady` | `(api) => void` | — | `items index playing total shuffle repeat play remove move setShuffle setRepeat` |
| `readonly`, `disabled` | boolean | — | no reorder / remove; nothing pressable |
| `class` | class | — | |

Limits: while shuffled the play order is random, so drag and Alt+↑ / ↓ are off (the grip hides). In a virtualized
section drag reaches the rendered rows and the auto-scroll at the edges; Alt+↑ / ↓ moves anywhere. Switching crossfade
or gapless reconnects the queue (the A-B loop is cleared).

## Accessibility

Each section is a `role="list"` named "Up next" (or the title); rows are list items with one Tab stop (roving:
↑ ↓ Home End), the playing row has `aria-current="true"` and says "Playing". Enter plays a row (on the playing row it
pauses / resumes), Delete or Backspace removes it, Alt+↑ / ↓ moves it and the new position is announced through the
AnnouncerManager ("Sabah moved to position 2 of 3"). A virtualized section's rows carry `aria-posinset` /
`aria-setsize`. Header controls are buttons with `aria-pressed` (shuffle, repeat, A-B, gapless) or menus with radio
items (spaced repeat, crossfade, sleep timer). The drag grip is pointer-only; the keyboard reorders with Alt+arrows.
RTL mirrors the layout, the progress line and the swipe; reduced motion keeps the bars still.

## Composed of

ListRow, Avatar, RowTools, IconButton, Badge, Menu, Empty, Disclosure, SectionLabel, VirtualList and Toast (the Undo
toast).
