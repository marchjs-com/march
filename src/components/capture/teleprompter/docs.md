# Teleprompter

A script that scrolls by itself at reading speed past a reading line, for a presenter in front of a camera. Big type
on a dark glass, the paragraph at the line lit and the read ones dimmed; a line in `[brackets]` is a scene note, shown
as a small cue pill ("[Switch to the screen]") and never read out. Play / pause, speed (lines per second), text size,
mirror (for beam-splitter glass) and restart are on its own bar; Space, ↑ / ↓, + / − and Home do the same, a drag or
the wheel sets the place by hand. The scroll is essential work on the motion engine's clock: it keeps running while
decorative motion is paused; only the lit paragraph's glide follows the motion setting.

```tsx
<Teleprompter text={script} speed={1.2} onEnd={() => $live = false} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `text` | `string` / accessor | | paragraphs split by blank lines; `[note]` lines are scene notes |
| `speed` / `onSpeedChange` | `0.2`–`4` lines per second | `1` | ↑ / ↓ change it by 0.1 |
| `size` | rem `1.25`–`4` | `2.25` | + / − change it |
| `mirror` | boolean | `false` | flips the text for beam-splitter glass |
| `playing` / `onPlayingChange` | boolean | own state | controlled with both |
| `onEnd` | `() => void` | | the end reached the reading line (it stops) |
| `cue` | `0.1`–`0.9` | `0.33` | where the reading line sits |
| `marker` | boolean / node | `true` | the reading line's arrows |
| `controls` | boolean / node | `true` | the bar, or your own |
| `keys` | boolean | `true` | Space, ↑ / ↓, + / −, Home, Page Up / Down |
| `motion` | `false` / `"none"` | | the lit paragraph changes without a glide |
| `labels` | `{ region, play, pause, restart, mirror, speed, size, end }` | translated | every text |
| `class` | class value | | |

`parseScript(text)` returns the blocks (`{ kind: "text" | "note", text }`) for your own view.

## Accessibility

A focusable region named "Teleprompter" with a toolbar: a play / pause toggle (`aria-pressed`), restart, two named
sliders and the mirror toggle. Every key works while the region has focus; the end of the script is announced
politely. The text is real text (screen readers read the whole script); reduced motion removes the paragraph glide.

## Composed of

IconButton, Slider
