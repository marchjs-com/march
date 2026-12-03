# JogWheel

A DJ-style scrub wheel. Drag around it to scrub (one turn = `secondsPerTurn`), flick it and it coasts on, slowing to
rest on the motion engine; detent ticks ring it, and with `spin` it turns with playback like a record (still under
reduced motion). Hold it and the player pauses, let go and it plays again. Give it a `player` and it seeks it; without
one it is a value in seconds (`bind:value`).

```tsx
<JogWheel player={player} secondsPerTurn={4} label="Scrub" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `player` | MediaPlayer | — | reads `time()`, `duration()`, `playing()`; calls `seek`, `pause`, `play` |
| `value` / `bind:value` | number (s) | `0` | the time without a player |
| `duration` | number (s) | the player's | the end (none: no end) |
| `secondsPerTurn` | number | `8` | seconds one full turn scrubs |
| `detents` | number | `24` | ticks per turn; an arrow key moves one (0 hides them) |
| `spin` | boolean | `true` | turns with playback (the angle follows the time) |
| `momentum` | boolean | `true` | a flick coasts on |
| `coast` | number (ms) | `900` | longest coast |
| `pauseWhileScrub` | boolean | `true` | pause the player while held |
| `size` | `"sm"` / `"md"` / `"lg"` / px | `"md"` | 120 / 160 / 220 px |
| `color` | ColorToken | primary | marker, label disc and major ticks |
| `label` | text / node | — | under the wheel; its accessible name |
| `center` | `(s) => node` / node / `false` | the time | the middle (a cover Picture, your own text) |
| `format` | `(s) => string` | `"1:23"` | text of a time |
| `valueText` | `(s, duration) => string` | `"1:23 of 4:05"` | spoken value |
| `grooves` | boolean | `true` | the record grooves |
| `motion` | `false` / `"none"` | on | off: no spin, no coast |
| `roleDescription` | string | `"jog wheel"` | spoken role name |
| `onScrubStart`, `onScrubEnd` | `(s) => void` | — | a scrub started (press) / ended (after the coast) |
| `onChange` | `(s) => void` | — | every time change |
| `disabled`, `readonly`, `class`, `id`, `aria-label`, `labelledby` | | — | |

```tsx
<JogWheel bind:value={$t} duration={245} size="lg" center={<Picture src={cover} alt="" />} color="brand-pink" />
<JogWheel player={player} spin={false} detents={12} secondsPerTurn={1} label="Frame" format={(s) => s.toFixed(2)} />
```

## Accessibility

`role="slider"` over the time: `aria-valuenow` in seconds, `aria-valuemax` the duration (when known), `aria-valuetext`
"1:23 of 4:05", `aria-roledescription="jog wheel"`. Arrows move a detent (Shift ten), Page Up / Down a turn, Home / End
the start and the end; left and right swap in right-to-left text. Reduced motion: it neither spins nor coasts.

## Composed of

Nothing: SVG ticks, a CSS platter, the drag behavior's `track` and the swipe behavior's `fling`.
