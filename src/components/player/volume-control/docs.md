# VolumeControl

The volume of a player: a mute toggle whose speaker shows 0–3 waves by level (they grow out of the cone, a cross when
muted) and a slider, horizontal or vertical, inline or in a popover that opens on hover or focus (`compact`). The wheel
changes it anywhere over the control, `max` up to 2 boosts above 100 % (tinted as a warning past the 100 % mark), and
`advanced` adds a settings panel with mono and balance. Give it a `player` and it drives it; without one it is a value
control (`bind:value`, `bind:muted`).

```tsx
<VolumeControl player={player} compact orientation="vertical" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `player` | MediaPlayer | — | reads `volume()` / `muted()`, calls `setVolume` / `setMuted` |
| `value` / `bind:value` | number | `1` | the volume without a player (0 … `max`) |
| `muted` / `bind:muted` | boolean | `false` | muted without a player |
| `onMute` | `(muted) => void` | — | the mute toggle changed |
| `max` | number | `1` | up to 2: boost above 100 %, tinted past the mark |
| `step` | number | `0.05` | wheel and arrow keys (the slider moves by 0.01) |
| `orientation` | `"horizontal"` / `"vertical"` | `"horizontal"` | |
| `compact` | boolean | `false` | only the button shows; the slider opens in a popover on hover / focus |
| `wheel` | boolean | `true` | the wheel changes the volume |
| `advanced` | boolean | `false` | a settings button: mono (Toggle) and balance (a bipolar Knob) |
| `mono` / `bind:mono`, `onMono` | boolean | `false` | mixed to one channel (march/av/fx applies it) |
| `balance` / `bind:balance`, `onBalance` | number | `0` | −1 left … 1 right (march/av/fx applies it) |
| `showValue` | boolean | `false` | the percentage next to the slider |
| `format` | `(v) => string` | `"75%"` | shown and spoken text of the volume |
| `icon` | `(level, muted) => node` | the speaker | your own icon (level 0–3) |
| `labels` | `{ mute, volume, settings, mono, balance }` | English through t`` | every text |
| `size` | `"sm"` / `"md"` | `"md"` | |
| `inverse` | boolean | `false` | on dark media (a video): light icon and track |
| `color` | ColorToken | primary | fill colour (`m:color` works too) |
| `motion` | `false` / `"none"` | on | the waves, the fill and the popovers move; off: they jump |
| `disabled`, `readonly`, `class`, `onChange` | | — | `onChange(v)` gets the volume |

```tsx
<VolumeControl bind:value={$vol} bind:muted={$muted} max={2} showValue />          // boost to 200 %
<VolumeControl player={player} advanced onMono={fx.mono} onBalance={fx.balance} />   // mono + balance panel
<VolumeControl player={player} compact inverse size="sm" />                          // on a video
```

## Accessibility

A group named "Volume". The mute button is a toggle (`aria-pressed`, its name stays "Mute"); the slider is a native
range named "Volume" with `aria-valuetext` "75%". On the mute button the arrows change the volume (Shift and Page keys
by four steps, Home 0, End 100 %), so the compact form works with the keyboard alone; left and right swap in
right-to-left text. Reduced motion: the waves and the fill jump.

## Composed of

IconButton (mute, settings), Slider (with its own track), Popover (compact slider, settings panel), Toggle (mono),
Knob (balance).
