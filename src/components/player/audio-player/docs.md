# AudioPlayer

One audio player in twelve looks, built from the media controls (PlayButton, Seekbar, TimeDisplay, VolumeControl,
SpeedControl, JogWheel) over a MediaPlayer and a Queue (march/av). Give it a `src`, an `item`, `items` / a `queue`, or
your own `player`; pick a `variant`: `full`, `compact` (a podcast row), `mini` (a slim bar; with `sticky` it docks at the
bottom outside the page and keeps playing across route changes, a tap opens the now-playing sheet), `voice` (a chat
voice message that lowers the music), `vinyl` (a record you can scratch, the tonearm swings in), `cassette` (two reels
trading tape), `now-playing` (blurred cover, breathing art, lyrics), `island` (a pill that springs open), `stack` (swipe
the card for the next track), `widget` (`size` s / m / l), `story` (segments, tap the sides, hold to pause) or
`audiobook` (chapters, bookmarks with notes, sleep timer with a rewind, speed per book). `theme="cover"` takes its
colours from the cover art, animated between tracks.

```tsx
<AudioPlayer src="/media/song.mp3" />
<AudioPlayer items={tracks} variant="vinyl" theme="cover" keys session />
<AudioPlayer player={appPlayer} queue={appQueue} variant="mini" sticky />
<AudioPlayer item={msg} variant="voice" bind:unheard={$fresh} />
<AudioPlayer item={book} variant="audiobook" resume bind:bookmarks={$marks} rewind={20} />
<AudioPlayer items={tracks} variant="now-playing" lyrics="/media/song.lrc" level={() => meter.level()} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `src` / `item` / `items` / `queue` | URL / MediaItem / MediaItem[] / Queue | — | what plays; items make a queue (`start` index) |
| `player` | MediaPlayer | own | the app's player (not disposed with the component); `onReady(api)` gets `{ player, queue, item, title, artist, cover, next, prev }` |
| `readTags` | boolean | `false` | title / artist / cover / chapters from the file's tags (loads `march/captions/tags`) when the item lacks them |
| `virtual` | boolean | `false` | no `<audio>` element: time runs by itself (previews, tests) |
| `variant` | see above | `"full"` | the look |
| `size` | `"s"` `"m"` `"l"` | `"m"` | widget size |
| `sticky` | boolean / key | — | mini: docked outside the page, survives route changes; one per key (`closeStickyPlayer(key)`) |
| `theme` | `"cover"` `"accent"` | `"accent"` | colours from the cover (march/av/palette) or the app accent |
| `color` | ColorToken | accent | colour of the controls |
| `controls` | boolean / list | all | `prev` `next` `skip` `seek` `time` `volume` `speed` `queue` `sleep` |
| `skipBack` / `skipForward` | seconds | `10` / `30` | the skip buttons (0 hides) |
| `keys` | boolean / MediaKeysOptions | — | Space, ←/→, J/K/L, M… while focus is inside (march/av/playback) |
| `session` | boolean | — | Media Session: lock screen, headset buttons |
| `resume` | boolean / ResumeOptions | — | start each item where it was left |
| `gapless` / `crossfade` | boolean / options; seconds / options | — | queue transitions (own player) |
| `sleepOptions` | minutes[] | 15, 30, 45, 60 | the sleep timer menu (plus "end of track") |
| `exclusive` / `mix` / `duck` / `background` | | true / — / voice: true / — | AudioManager options of the own player; `duck` with your player calls `audio().duck()` |
| `download` | node / `(item) => node` | — | the offline button (media library's OfflineButton) |
| `top` `actions` `controlsStart` `controlsEnd` `cover` `meta` `footer` | node / `(api) => node` / `false` | — | slots for every region; `cover` also takes an image URL |
| `waveform` / `peaks` | node / numbers | item's peaks | voice: your waveform, or the peak bars |
| `unheard` / `bind:unheard` | boolean | — | voice: the dot, cleared on the first play |
| `rates` | number[] | 1, 1.5, 2 | voice: the speed chip |
| `level` | accessor / `{ level() }` | — | now-playing: 0–1 the cover breathes with (AudioReactive plugs in here) |
| `lyrics` | node / CueTrack / URL / `false` | the item's lyrics track | now-playing: LyricsView or your node |
| `bookmarks` / `bind:bookmarks` | `{ time, note }[]` | kept per book | audiobook bookmarks |
| `rewind` | seconds | `15` | audiobook: rewound on the play after the sleep timer stopped it |
| `book` | string | item id | audiobook: key of the remembered speed and bookmarks |
| `onQueue` | `(queue) => void` | — | open the queue yourself instead of the Playlist popover |
| `onTrackChange`, `onPlay`, `onPause`, `onEnded`, `onTimeUpdate`, `onExpand`, `onClose` | | — | events |
| `motion` | boolean / `"none"` | on | `false`: nothing moves (reduced motion too) |
| `animations` | `{ spin, tonearm, reels, breathe, morph }` | built in | each `false` (off) or `(el, opts) => …` (yours) |
| `labels` | object | translated | every text: region, prev, next, back, forward, queue, sleep, nowPlaying, expand, close, speed, unheard, chapters, bookmarks, addBookmark, note, lyrics, upNext, swipe, story, rewound… |
| `class` | | — | other attributes go to the root |

Helpers: `closeStickyPlayer(key?)`, `hasStickyPlayer(key?)`. Inside a slot `usePlayer()` (march/av) finds the player.

## Accessibility

- The root is a `region` named "Audio player: <title>"; a new track is announced politely ("Now playing: …").
- Every control is the composed one: PlayButton (`aria-pressed`, "Play" / "Pause"), the Seekbar slider ("1:23 of
  4:05"), VolumeControl, SpeedControl, the JogWheel slider (vinyl), IconButtons with names (prev / next / ±N s).
- Keyboard: Tab through the controls; with `keys` the media keys work while focus is inside. Island: Escape folds it.
  Story: the transport under the frame does what the taps do. Stack: the prev / next buttons do what the swipe does.
- RTL: prev / next / skip glyphs mirror, the Seekbar mirrors, the story taps swap sides, the tonearm moves to the other side.
- Reduced motion or `motion={false}`: no spin, reels, breathing or morph; the controls swap at once.

## Composed of

PlayButton, Seekbar, TimeDisplay, VolumeControl, SpeedControl, JogWheel (the vinyl record), Playlist (the queue
popover, loaded on demand), LyricsView (now-playing, loaded on demand), IconButton, Button, Menu (sleep timer),
Popover, Drawer (the now-playing sheet of the mini player), Picture, Overlay (the blurred backdrop), OverflowText,
ListRow (chapters, the mini expand row, widget up next), Chip (voice speed), Badge (unheard dot), Avatar, TextInput
(bookmark notes), StoryProgress (story). Behaviours: swipe (stack, story), the motion engine, the AudioManager and the
announcer.
