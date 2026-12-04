# TimeRemapEditor

The speed panel of a clip. A graph shows the clip's speed over its length (or, switched, the source time over the
timeline time); each span between two keys is a pill you drag up or down to change its speed, each key a handle you
drag sideways; double-click adds a key. Under the graph: the duration before → after, a speed field, reverse, linear
or smooth ramps, frame blending (nearest, blend, or the renderer's optical-flow hook), a freeze frame at the playhead
and ramp presets as chips. The clip's curve lives in `clip.ext.remap` with `clip.timeMap = "remap"`, so march/studio
plays it through `registerTimeMap` (`installRemap()` of `march/video/pro/remap`). All math is `march/video/pro/remap`.

```tsx
import { TimeRemapEditor } from "march/components/video/time-remap-editor";
import { installRemap } from "march/video/pro/remap";
installRemap();

<TimeRemapEditor clip={clip} onChange={(c) => s.do("updateClip", c.id, c)} fps={project.fps} time={s.playhead} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `clip` / `bind:clip` | `Clip` (march/studio) | a 4 s clip | the clip; its curve in `ext.remap` |
| `onPreview` | `(clip) => void` | — | while dragging: the clip as it would be |
| `fps` | number | `25` | key steps, timecodes |
| `time` | seconds | — | the playhead (cursor line, "freeze here") |
| `presets` | `false` / `{ name: (clip, time) => clip }` | slow, fast, ramp in / out, bullet time, freeze, reverse | chips |
| `mode` | `"speed" \| "value"` | `"speed"` | which graph shows first |
| `graph`, `modeToggle`, `speedField`, `pitch`, `reverse`, `frames`, `curve`, `freeze`, `duration` | boolean | `true` | parts |
| `motion` | `false` / `{ curve, handle, preset }` | on | each `false` or `(el, opts) => …` (curve gets `from`, `to`, `draw`) |
| `readonly`, `disabled` | boolean | | |
| `labels` | object | — | every text, e.g. `panel`, `speed`, `freeze`, `segmentSpeed(n)`, `key(n)` |

Events: `onChange(clip)` after every edit, `onPreview(clip)` while dragging. `remapPresets()` returns the default
presets in the current language.

```tsx
<TimeRemapEditor clip={clip} graph={false} presets={{ "Half": (c) => setSpeed(c, 0.5) }} pitch={false} motion={false}
  labels={{ speed: "Tempo" }} />
```

## Keyboard

Segment pills: ↑ / ↓ change the speed by 5 % (Shift: 25 %), Enter moves to the speed field. Key handles: ← / → move by
one frame, ↑ / ↓ change the speed of the span after it, Delete removes the key.

## Accessibility

Every pill and handle is a `slider` with a name ("Segment 2 speed", "Key 3") and a value text (a percentage, "Freeze",
or a timecode); the duration readout is a polite live region; the graph itself is decorative (`aria-hidden`) because
the sliders carry the same information. The graph runs left to right in every writing direction, like a timeline.

## Composed of

Segmented (graph switch, frames, curve), NumberInput (speed, hold), Toggle (pitch, reverse), Chip
(presets), Button (freeze); `track` from the drag behaviors and `play()` for the curve morph and the pops.
