`AudioPlayer` is one audio player in twelve looks, built from the media controls (`PlayButton`, `Seekbar`, `TimeDisplay`, `VolumeControl`, `SpeedControl`, `JogWheel`) over a `MediaPlayer` and a queue from `march/av`. Give it a `src`, an `item`, a list of `items` (or a `queue`), or your own `player`, pick a `variant`, and it is a working player.

## When to use

- Music, podcast, voice-message or audiobook playback on a page: **AudioPlayer**, with the variant that fits the place.
- A player that must keep playing while the user moves between pages: `variant="mini"` with `sticky`.
- A video: use `VideoPlayer`. A bare button or a bar for your own layout: use `PlayButton` and `Seekbar` directly.

## How it works

The `variant` chooses the look: `full`, `compact` (a podcast row), `mini` (a slim bar), `voice` (a chat voice message that lowers other music), `vinyl` (a record you can scratch), `cassette` (two reels), `now-playing` (blurred cover and lyrics), `island` (a pill that springs open), `stack` (swipe the card for the next track), `widget` (`size` s, m or l), `story` (segments, tap the sides) and `audiobook` (chapters, bookmarks with notes, a sleep timer with a rewind, a speed per book). All variants share the same engine, so the options below work the same way in each, and `theme="cover"` takes its colours from the cover art.

With `sticky`, a `mini` player docks at the bottom of the page outside your routes, so a route change does not stop it. `hasStickyPlayer()` and `closeStickyPlayer()` read and close it from other code.

## Props

- `src`: One file to play (URL).
- `item`: One item with its metadata (title, artist, cover, chapters, peaks…).
- `items`: Several items: a queue is made for them.
- `queue`: A queue (march/av `queue()`), or items.
- `start`: Index of the item to start with (default 0).
- `player`: An existing MediaPlayer to show and drive (the app's own; it is not disposed with the component).
- `onReady`: Called once with the api (player, queue, metadata).
- `readTags`: Read title / artist / cover / chapters from the file's tags when the item lacks them (loads march/captions/tags).
- `virtual`: No <audio> element: time runs by itself (previews, tests).
- `variant`: The look (default "full").
- `size`: Size of the "widget" look: s, m (default) or l.
- `sticky`: Mini look: dock it at the bottom of the screen, outside the page, so it keeps playing across route changes; a text is its key (one per key).
- `theme`: "cover": colours from the cover art (animated between tracks); "accent" (default): the app accent.
- `color`: A theme colour token for the controls (default the accent).
- `controls`: Which controls show: true (default, all that fit the look), false, or a list.
- `skipBack`: Seconds of the back button (default 10; 0 hides it).
- `skipForward`: Seconds of the forward button (default 30; 0 hides it).
- `keys`: Media keys (Space, ←/→, J/K/L, M…) while focus is inside, or their options.
- `session`: Media Session: lock screen, headset buttons, the OS media overlay.
- `resume`: Start each item where it was left (local storage), or its options.
- `gapless`: No gap between queue items (needs a queue and an own player).
- `crossfade`: Crossfade between queue items: seconds or options.
- `sleepOptions`: Minutes offered by the sleep timer menu (default 15, 30, 45, 60).
- `exclusive`: One sound at a time: starting this one pauses the others (default true).
- `mix`: Play along with other players (never paused by them, never pauses them).
- `duck`: Lower the other players while this one plays (default true for "voice").
- `background`: Hidden tab: "play", "pause" or "mute" (default: the AudioManager's).
- `download`: Download / offline button: a node or `(item) => node`.
- `top`: Above everything (a node or `(api) => node`).
- `actions`: Own buttons beside the tools.
- `controlsStart`: Before the transport buttons.
- `controlsEnd`: After the transport buttons.
- `cover`: The cover: an image URL, your own node, `(api) => node`, or false.
- `meta`: Title and artist: your own node, `(api) => node`, or false.
- `footer`: Below everything.
- `waveform`: "voice": your own waveform instead of the peak bars (a node or `(width) => node`).
- `peaks`: "voice": peaks 0–1 (default the item's).
- `unheard`: "voice": not listened to yet (a dot); `bind:unheard` clears it on the first play.
- `setUnheard`: Writes unheard back (set by `bind:unheard`).
- `rates`: "voice": the rates the speed chip walks through (default 1, 1.5, 2).
- `level`: "now-playing": level 0–1 the cover breathes with (an accessor or `{ level() }`).
- `lyrics`: "now-playing": lyrics as a node, a parsed CueTrack or a URL (LyricsView).
- `bookmarks`: "audiobook": bookmarks; `bind:bookmarks` writes them back (default: kept per book in local storage).
- `setBookmarks`: Writes bookmarks back (set by `bind:bookmarks`).
- `rewind`: "audiobook": seconds rewound when playing again after a pause of the sleep timer (default 15; 0 = off).
- `book`: "audiobook": the book's id for the remembered speed and bookmarks (default the item id).
- `onQueue`: Open the queue somewhere else (instead of the Playlist popover).
- `onTrackChange`: The item changed.
- `onTimeUpdate`: Time in seconds while playing.
- `onExpand`: "mini" / "island": opened or closed.
- `onClose`: The sticky mini player was closed.
- `motion`: Motion: true (default) or false / "none" (nothing moves). Reduced motion is respected.
- `animations`: Each named animation: false turns it off, a function replaces it.
- `labels`: Own texts.
- `class`: Extra classes on the root.

## Example

```tsx
import { AudioPlayer } from "march/player";

export const Episode = () => <AudioPlayer src="/media/episode-4.mp3" variant="compact" />;

export const Album = (p: { tracks: { src: string; title: string; artist: string; cover?: string }[] }) => (
  <AudioPlayer items={p.tracks} variant="vinyl" theme="cover" />
);

// a docked bar that keeps playing across route changes
export const Dock = () => <AudioPlayer src="/media/radio.mp3" variant="mini" sticky="radio" />;
```

## Common mistakes

- Using `sticky` with another variant: only `variant="mini"` docks.
- Giving both `src` and `items`: choose one source; `items` or a `queue` is for lists.
- Building a second player for a button elsewhere: pass the same `player` so they stay in step.
