# Seekbar

The timeline of a player. The played fill glides with the clock; buffered ranges, chapter segments (cut by small gaps),
highlighted spans (intro, recap, credits), bookmarks and timestamped comments (a dot, or a small avatar above the
track) and the A-B loop sit on the track; a "most played" heat line rises above it on hover, and a waveform can sit
above it. Hovering shows a bubble with the time, the chapter / range / mark name and a video thumbnail (a sprite
tile). Dragging scrubs: the thumb grows, the bubble follows, and the player seeks on release (or live).

```tsx
<Seekbar player={player} />
<Seekbar bind:value={$t} duration={245} chapters={chapters} marks={[{ time: 42, label: "Best part" }]} />
<Seekbar player={player} live heatShow="always" ranges={[{ start: 0, end: 32, kind: "intro", label: "Intro" }]} thumbnail={(t) => tileAt(t)} />
```

## Props

| Prop | |
|---|---|
| `player` | A MediaPlayer (march/av): reads `time()`, `duration()`, `buffered()`, `chapters()`, `loop()`, `live()`, `item()` (thumbnails, heat, peaks); seeks with `seek()`. |
| `value` / `bind:value` / `duration` | Without a player (seconds). |
| `onSeek` / `onSeekStart` / `onSeekEnd` | The time to go to; a drag or key starts; a drag ends. |
| `onScrub` | The time under the finger while dragging (`null` at the end). |
| `live` | Seek while dragging (default: on release; the thumb and bubble preview). |
| `buffered` | Buffered ranges (default the player's). |
| `chapters` | Chapters `{ start, end?, title, image? }` (default `player.chapters()`): segments with gaps, the title in the bubble and the spoken value. |
| `ranges` | Highlighted spans `{ start, end, label?, kind? }`: `intro`, `recap`, `credits` have their own colors; the label shows in the bubble. |
| `marks` / `onMark` | Bookmarks and comments `{ time, label?, color?, avatar? }`: a dot on the track, or a round Avatar above it; a press seeks there. |
| `snap` | A drag near a mark or a chapter start sticks to it (default `true`). |
| `loop` | The A-B loop `{ a, b }` (default `player.loop()`), with A / B pins. |
| `thumbnail` / `thumbnailWidth` | `(t) => url | { url, x, y, w, h }` (a sprite tile); default the item's `thumbnails`, then the chapter image; `false` for none. Width in the bubble (default 160 px). |
| `heat` / `heatShow` | "Most played" values (0–1 per slice; default the item's `heat`; `false` hides), a smooth line shown on `hover` (default) or `always`. |
| `waveform` / `peaks` | A waveform node, or `(width) => node`, above the track; without it `peaks` (default the item's) draw simple bars, tinted where played. |
| `bubble` | `true` (default), `false`, or `(info) => node` (`{ time, chapter, range, mark, thumbnail }`). |
| `thumb` | `true` (default), `false`, or your own node. |
| `keyStep` / `fineStep` / `pageStep` | Arrow keys (5 s), with Shift (1 s), PageUp / PageDown (0.1 of the length). |
| `size` / `color` | `sm`, `md`, `lg` (track thickness); a theme color token for the fill and thumb. |
| `motion` | The thumb grows and the bubble pops; `false` (or reduced motion) keeps them still. |
| `format` / `valueText` / `labels` | Clock text; the spoken value (default "1:23 of 4:05, Chapter"); `{ seek, of, live }`. |
| `disabled` / `class` | Cannot move; extra classes (other attributes go to the root). |

## Accessibility

- One `role="slider"` (one Tab stop) with `aria-valuemin/max/now` in seconds and `aria-valuetext` "1:23 of 4:05",
  plus the chapter name.
- Keys: ← → ±5 s (Shift ±1 s), ↑ ↓ the same, PageUp / PageDown ±10%, Home / End; in right-to-left text the arrows and
  the drag are mirrored. Escape during a drag cancels it.
- The bubble, the dots, the faces and the art are decoration for pointer users (`aria-hidden`); their names reach
  keyboard users through the spoken value. A live stream reads "Live" and cannot be moved.
- With reduced motion or `motion={false}` nothing grows or pops.

## Composed of

TimeDisplay (the time in the bubble), Avatar (comment faces), the drag behavior's `track` and `arrowStep`, and the
motion engine's `play()` (the growing thumb).
