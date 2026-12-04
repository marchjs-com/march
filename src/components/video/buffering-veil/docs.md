# BufferingVeil

The buffering indicator of a video player. It covers the player only when the player has been waiting for data longer
than `delay` (350 ms by default, so a short stall never flashes), softly dims the picture, and draws a fluid
indicator in the theme's colours:

- **liquid** (default): four soft blobs (the accent and the HADİ orange, blue, green, purple) orbit the centre at
  different speeds and directions and melt into each other through an SVG goo filter;
- **ring**: the shared `Spinner`, sized up for the player;
- **pulse**: a breathing core with accent waves.

The liquid and pulse loops run on the motion engine (`play()` with endless iterations), so global speed and "pause
all" act on them; the ring is Spinner's own turn. With `motion={false}` or reduced motion every variant stands still.

```tsx
<BufferingVeil player={player} />
<BufferingVeil active={$loading} variant="ring" dim={false} delay={0} />
```

Put it inside the player's positioned box (it fills it; it never takes clicks).

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `player` | `MediaPlayer` | — | shows while `player.waiting()` |
| `active` | accessor | — | the same without a player |
| `delay` | ms | `350` | wait before showing |
| `variant` | liquid, ring, pulse | liquid | the indicator |
| `dim` | boolean | `true` | darken the picture behind |
| `label` | string | `t\`Loading\`` | the accessible name |
| `motion` | `false` | — | a still indicator; reduced motion does the same |
| `class` | class | — | parts: `m-buf-veil`, `m-buf-art`, `m-buf-blob`, `m-buf-b1`…`m-buf-b4`, `m-buf-core`, `m-buf-ring-spin`, `m-buf-wave` |

## Accessibility

`role="status"` with the label ("Loading") as its name and as hidden text, so screen readers hear it once when it
appears. The drawing is hidden from them. Endless motion stops under reduced motion.

Only the ring is a March component (Spinner): no component draws a goo-filter blob loop or a ripple pulse, so those are
the veil's own SVG.
