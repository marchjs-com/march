`VolumeControl` is the volume of a player: a mute toggle whose speaker shows 0 to 3 waves by level (they grow out of the cone, and a cross shows when muted) and a slider, horizontal or vertical, inline or in a popover that opens on hover or focus (`compact`). The wheel changes it anywhere over the control, `max` up to 2 boosts above 100 percent (tinted as a warning past the 100 percent mark), and `advanced` adds a settings panel with mono and balance.

## When to use

- Any audio or video player: put it in the controls bar.
- A mixer channel or an app-wide volume, using `bind:value` and no player.
- A rotary look: use `Knob`.

## How it works

It has the shared control props of every March form control. Give it a `player` and it drives the player's volume, muted state and (with `advanced`) mono and balance; without one it is a value control: `bind:value`, `bind:muted`, `bind:mono`, `bind:balance`. `orientation` is `"horizontal"` or `"vertical"`, `compact` moves the slider into a popover, `wheel` enables the mouse wheel, and `step` is the key step. With a `player`, the boost above 100 percent, mono and balance are applied by `march/av/fx` (`onMono` and `onBalance` report them).

## Props

It shares the control props of every March form control (`value`, `setValue`, `onChange`, `id`, `name`, `class`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `onBlur`, `onFocus`) and adds:

- `player`: The player it drives (setVolume / setMuted) and reads; without it the value props hold the state.
- `muted`: Muted: a value, or `bind:muted`.
- `setMuted`: Writes muted back (set by `bind:muted`).
- `onMute`: Called when the mute toggle changes.
- `max`: Largest volume (default 1); up to 2 boosts above 100 %, tinted as a warning past 1.
- `step`: Step of the slider, the keys and the wheel (default 0.05).
- `orientation`: "horizontal" (default) or "vertical".
- `compact`: Only the mute button shows; the slider opens in a popover on hover or focus.
- `wheel`: The wheel changes the volume while the pointer is over it (default true).
- `advanced`: A settings button with mono and balance (default false).
- `mono`: Mono (both channels mixed): a value, or `bind:mono`.
- `setMono`: Writes mono back (set by `bind:mono`).
- `onMono`: Called when mono changes (march/av/fx applies it).
- `balance`: Balance −1 (left) … 1 (right): a value, or `bind:balance`.
- `setBalance`: Writes balance back (set by `bind:balance`).
- `onBalance`: Called when balance changes (march/av/fx applies it).
- `showValue`: The percentage next to the slider (default false).
- `format`: Text of the volume (shown and spoken), default "75%".
- `icon`: Your own speaker: `(level 0–3, muted) => node`.
- `labels`: Texts: mute, volume, settings, mono, balance.
- `size`: "sm" or "md" (default).
- `inverse`: On dark media (a video): light icon and track.
- `color`: Theme colour of the fill.
- `motion`: Motion of the waves and the fill: on (default) or `false` / "none".

## Example

```tsx
import { VolumeControl } from "march/player";

export const Volume = (p: { player: any }) => <VolumeControl player={p.player} compact />;

// a standalone value, with a boost up to 200%
let $v = 0.8;
export const Mixer = () => <VolumeControl bind:value={$v} max={2} orientation="vertical" />;
```

## Common mistakes

- Setting `max` above 1 on a plain `<audio>` element: the browser limits its volume to 1; the boost needs the March engine.
- Putting the slider inline in a narrow bar: use `compact` so it opens as a popover.
