# PlayButton

The play / pause button of a player. The icon morphs between the triangle and the two bars on the motion engine (one
path, point by point), the press gives a small spring, and a ring turns around it while the player waits for data.
Give it a `player` (march/av) and it reads `playing()` / `waiting()` and calls `toggle()`; without one it works with
`playing` / `onToggle` (or `bind:playing`).

```tsx
<PlayButton player={player} />
<PlayButton bind:playing={$on} variant="glass" size="xl" />
<PlayButton player={player} variant="soft" playIcon={<MyPlay />} pauseIcon={<MyPause />} motion="fade" labels={{ play: "Listen" }} />
```

## Props

| Prop | |
|---|---|
| `player` | A MediaPlayer (march/av): reads `playing()` and `waiting()`, a press calls `toggle()`. |
| `playing` / `bind:playing` | Playing now, without a player. |
| `waiting` | Waiting for data, without a player: shows the ring. |
| `onToggle` | Called with the new state after a press (with or without a player). |
| `variant` | `solid` (default, the accent with a soft glow while playing), `soft` (a tint), `ghost` (the icon), `glass` (frosted, over video or a cover). |
| `size` | `sm`, `md` (default), `lg`, `xl`. |
| `shape` | `round` (default) or `square` (rounded corners). |
| `color` | A theme color token for the fill. |
| `playIcon` / `pauseIcon` | Your own icons (nodes): they cross-fade (with a turn) instead of morphing. |
| `ring` | The waiting ring: `true` (default, a Spinner), `false`, or your own node. |
| `motion` | `"morph"` (default), `"fade"`, `false` (instant), or `(svg, playing) => void` to run your own. Reduced motion swaps at once. |
| `labels` | `{ play, pause, buffering }`: the accessible names (default "Play", "Pause", "Loading", translated). |
| `disabled` | Cannot be pressed. |
| `class` | Extra classes; other attributes go to the button. |

## Accessibility

- A native `<button>` (IconButton): Enter and Space press it, focus ring from the theme.
- Its name says what a press does ("Play" / "Pause", "Loading" while waiting) and `aria-pressed` tells whether it
  plays; `aria-busy` is set while it waits.
- Motion is decoration only: with reduced motion or `motion={false}` the icon swaps at once.

## Composed of

IconButton (the button, its name and focus), Spinner (the waiting ring), and the motion engine's `morphIcon` (the
play ↔ pause path morph).
