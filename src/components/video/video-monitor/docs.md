# VideoMonitor

The source / program monitor of a professional editor. Source mode shows a clip with a `<video>`; program mode hands
your renderer a canvas and a time (`render(time, canvas)`), letterboxed to the `width` × `height` aspect. Above the
picture: the mode chip and the SMPTE timecode (drop frame at 29.97 / 59.94); click it (or press `=`) to type a go-to
time (`+10`, `-1:00`, `1234`, `1.5s`, `01:00:00:00`). Under it: the mark bar with the in / out range, your markers and
the playhead, and a glass transport with mark, go-to, step, play, loop, the shuttle and the edit buttons (insert /
overwrite in source mode, lift / extract in program mode). Playback runs on the motion clock wherever a `<video>`
cannot play by itself (program mode, reverse and fast rates), so the global speed and "pause all" apply.

```tsx
<VideoMonitor src="/media/interview.mp4" bind:time={$t} bind:markIn={$in} bind:markOut={$out} onInsert={(e) => insertClip(e)} />
<VideoMonitor mode="program" render={(t, canvas) => renderer.draw(t, canvas)} duration={seq.duration} fps={29.97} guides={["safe", "thirds"]} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `mode` | `"source" \| "program"` | `"source"` (`"program"` with only `render`) | fixed at creation |
| `src` | string | — | media URL (source mode) |
| `muted` | boolean | `true` | the `<video>` |
| `render` | `(time, canvas) => void \| Promise<void>` | — | draws a frame (program mode); an async one is not called again before it is done |
| `width`, `height` | number | `1920`, `1080` | picture aspect; the canvas gets the shown size × devicePixelRatio (at most this size) |
| `fps` | number | `25` | frame snapping, steps, timecode |
| `duration` | seconds | the media's | |
| `time` / `bind:time` | seconds | `0` | frame-snapped |
| `playing` / `bind:playing` | boolean | `false` | |
| `markIn`, `markOut` / `bind:` | seconds or `null` | `null` | |
| `loop` | boolean | `false` | loop between the marks (or the whole length) |
| `rates` | number[] | `[1, 2, 4, 8, 16]` | J / L rates; the last is the shuttle's end |
| `markers` | `{ at, color?, label? }[]` | — | ticks on the mark bar |
| `guides` | `"safe" \| "thirds" \| "center"`, an array, `false` | `false` | action safe 93%, title safe 90%, rule of thirds, centre cross |
| `timecode`, `markBar`, `shuttle`, `rateBadge` | boolean | `true` | parts |
| `transport` | boolean / `("marks" \| "goto" \| "step" \| "play" \| "loop" \| "edit")[]` | `true` | the toolbar or its groups (keys still work) |
| `modeChip` | boolean / Node | `true` | the "Source" / "Program" chip, or your own |
| `toolbarEnd` | node / `false` | — | extra buttons at the toolbar's end |
| `motion` | `false` / `{ mark, flash, badge, guides, head }` | on | each `false` or `(el, opts) => …` |
| `readonly`, `disabled` | boolean | | readonly: no marks or edits (playback works) |
| `labels` | object | — | `monitor`, `source`, `program`, `timecode`, `goTo`, `goToHint`, `duration`, `markBar`, `playhead`, `transport`, `markIn`, `markOut`, `goIn`, `goOut`, `stepBack`, `stepForward`, `play`, `pause`, `loop`, `insert`, `overwrite`, `lift`, `extract`, `shuttle`, `rate(r)` |

Events: `onTimeChange(t)`, `onPlayChange(playing)`, `onMarksChange({ in, out })`, `onRateChange(rate)`, `onFrame(t)`
(each drawn frame), `onInsert` / `onOverwrite` / `onLift` / `onExtract` (`{ in, out, time }`, marks `null` when not set),
`onReady(api)` with `{ play, pause, toggle, seek(t), step(n), setRate(r), markIn(t?), markOut(t?), clearMarks(), canvas(), video() }`.
`rateText(r)` gives the badge text (2 → "2×", −4 → "−4×", 0.25 → "¼×").

```tsx
<VideoMonitor src={clip} transport={["play", "marks"]} shuttle={false} timecode={false} modeChip={false}
  motion={{ flash: false, mark: (el) => el.animate([{ opacity: 0 }, { opacity: 1 }], 200) }} labels={{ play: "Start" }} />
```

## Keyboard

The monitor is one focusable group. J / K / L shuttle (repeat L or J to go faster, hold K with J or L for quarter
speed), ← → one frame (Shift: ten), Home / End, Space play / pause, I / O set the marks, Shift+I / Shift+O go to them,
Alt+I / Alt+O / Alt+X clear them, `,` insert and `.` overwrite (source), `;` lift and `'` extract (program), `=` the
go-to field (Enter jumps, Escape closes).

## Accessibility

The playhead is a `slider` whose `aria-valuetext` is the timecode; the transport is a toolbar whose buttons name their
key; the rate badge is a polite live region; the timecode button says the time. Time runs left to right in every
writing direction on the mark bar.

## Composed of

TimeRuler (the mark bar's playhead and drag), Toolbar and IconButton (transport), Slider (shuttle), TextInput (go-to
field), Chip (mode), Badge (rate); the motion clock (`onFrame`) and `play()`; `march/video/pro/timecode` for timecode,
go-to parsing, J-K-L and shuttle rates.
