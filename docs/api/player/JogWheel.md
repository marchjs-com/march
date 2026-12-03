`JogWheel` is a DJ-style scrub wheel. Drag around it to scrub (one turn is `secondsPerTurn` seconds), flick it and it coasts on, slowing to rest on the motion engine. Detent ticks ring it, and with `spin` it turns with playback like a record.

## When to use

- Fine scrubbing of audio, a podcast or a lyric timing job, where a bar is too coarse.
- A tactile control for video editing tools.
- A plain timeline: use `Seekbar`.

## How it works

Give it a `player` and it seeks that player; while you hold it the player pauses, and when you let go it plays again (`pauseWhileScrub`). Without a `player` it is a value control in seconds: `bind:value`, `onChange`, and an optional `duration` limit. It has the shared control props of every March form control. The wheel responds to a drag, the keyboard (arrows move a detent, Page keys a whole turn) and the pointer wheel; its role is a slider over the time. Under reduced motion it still turns while playing, but momentum is off.

## Props

It shares the control props of every March form control (`value`, `setValue`, `onChange`, `id`, `name`, `class`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `onBlur`, `onFocus`) and adds:

- `player`: The player it seeks and reads (time, duration, playing).
- `duration`: Length in seconds (default the player's; without either there is no end).
- `secondsPerTurn`: Seconds one full turn scrubs (default 8).
- `detents`: Detent ticks per turn; an arrow key moves one (default 24, 0 hides the ticks).
- `spin`: Turn with playback like a record (default true; still under reduced motion).
- `momentum`: Coast on after a flick (default true).
- `coast`: How long a fling coasts at most, in ms (default 900).
- `pauseWhileScrub`: Pause the player while the wheel is held, play again after (default true).
- `size`: "sm" (120 px), "md" (160 px, default), "lg" (220 px) or px.
- `color`: Theme colour of the marker and the ring.
- `label`: Visible name under the wheel (also its accessible name).
- `center`: The middle: `(seconds) => node`, a node, or `false`; default the time.
- `format`: Text of a time (default "1:23").
- `valueText`: Spoken value (default "1:23 of 4:05").
- `grooves`: The grooves of the platter (default true).
- `motion`: Motion: spin and coasting on, or `false` / "none".
- `roleDescription`: Spoken role name (default "jog wheel").
- `onScrubStart`: Called when a scrub starts (press).
- `onScrubEnd`: Called when a scrub has ended (after coasting).

## Example

```tsx
import { JogWheel } from "march/player";

// seeks a player: one turn is 4 seconds
export const Scrub = (p: { player: any }) => <JogWheel player={p.player} secondsPerTurn={4} label="Scrub" />;

// a plain value in seconds
let $t = 0;
export const Value = () => <JogWheel bind:value={$t} duration={240} spin={false} />;
```

## Common mistakes

- Using it for coarse jumps over a long file: one turn is only a few seconds; add a `Seekbar` for big moves.
- Giving a `player` and `bind:value` together: with a `player`, the player is the value.
