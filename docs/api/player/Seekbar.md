`Seekbar` is the timeline of a player. The played fill glides with the clock; buffered ranges, chapter segments, highlighted spans (intro, recap, credits), bookmarks and timestamped comments, and the A-B loop sit on the track; a "most played" heat line rises above it on hover; a waveform can sit above it. Hovering shows a bubble with the time, the chapter name and a video thumbnail. Dragging scrubs: the thumb grows, the bubble follows, and the player seeks on release (or live).

## When to use

- The progress bar of any audio or video player, with chapters or marks.
- A scrubbable value in seconds without a player (`bind:value`).
- For a fine, dial-like scrub, use `JogWheel`; for comments on the track, `TimedComments` builds on it.

## How it works

With a `player` it reads time, duration and buffering and seeks it; without one use `value`, `duration` and `onSeek`. `chapters`, `ranges`, `marks` and `heat` are data arrays; `thumbnail` is a function from time to a sprite tile (`{ url, x, y, w, h }`); `waveform` or `peaks` draw a waveform behind the track; `heatPath()` makes the smooth heat line. Keys move by `keyStep` (arrows), `fineStep` (with Shift) and `pageStep`; chapter edges and marks snap when you drag near them. A live stream (`live`) shows a LIVE edge. The accessible text of the value is a spoken time, which `valueText` and `format` can change. Times are written with `clockText()`.

## Props

- `player`: The player to read and drive (march/av). Without it, `value` / `duration` / `onSeek` are used.
- `value`: Current time in seconds (without a player); `bind:value` writes the seeked time back.
- `duration`: Length in seconds (without a player).
- `onSeek`: Called with the time to go to (after a drag, a click, a key, a mark).
- `onSeekStart`: A drag or a key press starts.
- `onSeekEnd`: A drag ends (after the seek).
- `onScrub`: The time under the finger while dragging (null when it ends).
- `live`: Seek while dragging (default: only on release; the thumb and the bubble preview the time).
- `buffered`: Buffered ranges in seconds (default: the player's).
- `chapters`: Chapters: segments with gaps, the title in the bubble (default: the player's).
- `ranges`: Highlighted spans (`kind` intro, recap, credits or your own); the label shows in the bubble.
- `marks`: Bookmarks / timestamped comments: a dot on the track (or an avatar above it); a press seeks there.
- `onMark`: Called when a mark is pressed.
- `snap`: Dragging near a mark or a chapter start sticks to it (default true).
- `loop`: The A-B loop region (default: the player's `loop()`); null hides it.
- `thumbnail`: Thumbnail for a time (an URL or a sprite tile); default: the item's `thumbnails`, then the chapter image.
- `thumbnailWidth`: Width of the thumbnail in the bubble, px (default 160).
- `heat`: "Most played" heat (0–1 per equal slice), drawn as a smooth line above the track; default: the item's `heat`; false hides it.
- `heatShow`: When the heat line shows: "hover" (default) or "always".
- `waveform`: A waveform above the track: a node, or `(width) => node`.
- `peaks`: Peaks (0–1) drawn as simple bars when no `waveform` is given; default: the item's `peaks`.
- `bubble`: The hover bubble: true (default), false, or `(info) => node` for your own content.
- `thumb`: The thumb: true (default), false, or your own node.
- `keyStep`: Seconds an arrow key moves (default 5); Shift: `fineStep`.
- `fineStep`: Seconds an arrow key moves with Shift (default 1).
- `pageStep`: Share of the length PageUp / PageDown moves (default 0.1).
- `size`: sm, md (default) or lg: the track's thickness.
- `color`: A theme color token for the played fill and the thumb (default: the accent).
- `motion`: The thumb grows under the pointer and the bubble pops: false (or reduced motion) keeps them still.
- `format`: Clock text of a time (bubble and spoken value); default "1:23" / "1:02:03".
- `valueText`: Spoken value (`aria-valuetext`); default "1:23 of 4:05" plus the chapter.
- `labels`: Own texts: `seek` (the name, "Seek"), `of` ("{0} of {1}"), `live` ("Live").
- `disabled`: Cannot be moved.
- `class`: Extra classes on the root.

## Example

```tsx
import { Seekbar } from "march/player";

export const Bar = (p: { player: any }) => <Seekbar player={p.player} />;

// without a player
let $t = 0;
export const Standalone = () => (
  <Seekbar
    bind:value={$t} duration={245}
    chapters={[{ time: 0, title: "Intro" }, { time: 60, title: "Verse" }]}
    marks={[{ time: 42, label: "Best part" }]}
  />
);
```

## Common mistakes

- Giving `chapters` in milliseconds: times are in seconds.
- Updating `value` on every frame in your own handler while the user drags: let the component hold the scrub state and read `onSeek`.
- Drawing a waveform without `peaks` or a `waveform` slot: the track stays a simple line.
