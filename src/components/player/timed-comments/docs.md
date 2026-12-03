# TimedComments

Comments pinned to moments of a track. Avatars sit at their times along the track, above a waveform (the
`waveform` slot, or `peaks` drawn as simple bars by Seekbar until a real Waveform is given); hover or focus shows the
comment in a bubble; while the track plays, the comment at the current time pops up by itself; a press seeks there.
Comments too close to tell apart gather into one pin with a count and open as a list. Arrow keys move between pins,
and a field adds a comment at the moment you started typing.

```tsx
<TimedComments player={player} comments={$comments} me={{ name: "Ada" }}
  onAdd={(text, at) => ($comments = [...$comments, { time: at, text, name: "Ada" }])} />
<TimedComments time={$t} duration={245} playing={$on} peaks={peaks} comments={list} onSeek={(s) => ($t = s)} cluster={40} />
```

## Props

| Prop | |
|---|---|
| `comments` | `{ id?, time, text, name, avatar?, color? }[]` (any order). |
| `player` | A MediaPlayer (march/av): time, length, playing; pins and the track seek it. |
| `time` / `duration` / `playing` | Without a player. |
| `onSeek` | The time to go to (a pin or the track). |
| `waveform` | A waveform node, or `(width) => node` (Seekbar's waveform slot). |
| `peaks` | 0–1 values drawn as bars when there is no `waveform` (default the item's peaks). |
| `onAdd` / `add` / `me` | `(text, seconds)` for a new comment; `add` shows or hides the field (default: with `onAdd`); `me`: `{ name, avatar }` beside it. |
| `popup` / `popupMs` | The comment at the current time pops up while playing (default `true`, for 3500 ms). |
| `cluster` | Pins closer than this many pixels gather (default 28; `0` never). |
| `announce` | Read popped comments in a polite live region (default `false`). |
| `size` | `sm`, `md` (default), `lg`: the track and the avatars. |
| `format` | Clock text `(seconds) => string`. |
| `renderComment` | `(comment) => node`: your own bubble content. |
| `motion` | Bubbles pop and the popped pin bounces; `false` (or reduced motion) keeps them still. |
| `labels` | `{ comments, cluster ("{0} comments at {1}"), pin ("{0} at {1}: {2}"), placeholder ("Comment at {0}…"), post }`. |
| `class` | Extra classes; other attributes go to the root. |

`clusterComments(list, duration, width, gap)` is the grouping alone.

## Accessibility

- The pins are one `toolbar` ("Comments") with one Tab stop: ←/→ (mirrored in right-to-left), Home / End move between
  them, Enter / Space seek, Escape closes the bubble. Each pin is named "Ada at 1:23: the comment" (or "3 comments at
  1:23"); the open bubble is a `tooltip` the pin points at with `aria-describedby`.
- The track is Seekbar's slider ("1:23 of 4:05"). The field is labelled "Comment at 1:23…".
- Popped comments are silent unless `announce` is on (a polite status).

## Composed of

Seekbar (track, waveform slot, peaks bars), Avatar (pins, bubbles, you), IconButton (a pin), Badge (count of a group),
TextInput (the field), Button (Post).
