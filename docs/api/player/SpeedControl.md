`SpeedControl` sets the playback speed from 0.25x to 4x: preset rates in a segmented picker, fine steps with minus and plus and a slider (0.05), a "preserve pitch" toggle and "smart speed" (skip silences; it is emitted, and the engine applies it). Inline, or behind a compact button that shows the rate ("1.25x") and opens the same panel in a popover. The keys `<` and `>` step through the presets.

## When to use

- Podcast, lecture or audiobook players, where listeners want 1.25x or 1.5x.
- Language learning (slower speech), or review of video (faster).
- A button in the controls bar of a player: use `compact`.

## How it works

It has the shared control props of every March form control. Give it a `player` and it drives the player; without one, use `bind:value`. `presets` lists the quick rates, `min`, `max` and `step` set the range, `fine` shows the fine steps, `pitchToggle` and `smartToggle` show the two toggles, with their state in `preservePitch` and `smartSpeed` (each with a setter and a callback). `keys` turns the `<` and `>` shortcuts on or off, and `labels` changes every text.

## Props

It shares the control props of every March form control (`value`, `setValue`, `onChange`, `id`, `name`, `class`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `onBlur`, `onFocus`) and adds:

- `player`: The player it drives (setRate, setPreservePitch) and reads.
- `presets`: The rates offered as presets (default 0.5, 0.75, 1, 1.25, 1.5, 2).
- `min`: Slowest rate (default 0.25).
- `max`: Fastest rate (default 4).
- `step`: Fine step of −/+ and the slider (default 0.05).
- `compact`: A button showing the rate ("1.25×") opens the controls in a popover.
- `fine`: The fine row (−, slider, +): `false` hides it.
- `pitchToggle`: The "preserve pitch" toggle: `false` hides it.
- `smartToggle`: The "smart speed" toggle: `false` hides it.
- `preservePitch`: Keep the pitch while the rate changes: a value or `bind:preservePitch` (with a player: the player's).
- `setPreservePitch`: Writes preservePitch back (set by `bind:preservePitch`).
- `onPreservePitch`: Called when "preserve pitch" changes.
- `smartSpeed`: Skip silences: a value or `bind:smartSpeed`; the engine applies it.
- `setSmartSpeed`: Writes smartSpeed back (set by `bind:smartSpeed`).
- `onSmartSpeed`: Called when "smart speed" changes.
- `format`: Text of a rate (default "1.25×").
- `keys`: Keys < and > step through the presets while focus is inside (default true).
- `labels`: Texts: speed, title, presets, slower, faster, preservePitch, smartSpeed, smartHint.
- `size`: "sm" or "md" (default).
- `inverse`: On dark media: a light compact button.
- `color`: Theme colour.
- `motion`: Motion (the rate pops when it changes, the popover enters): on, or `false` / "none".

## Example

```tsx
import { SpeedControl } from "march/player";

// a button that shows "1.25x" and opens the panel
export const Speed = (p: { player: any }) => <SpeedControl player={p.player} compact />;

// inline, with your own presets
let $rate = 1;
export const Inline = () => <SpeedControl bind:value={$rate} presets={[0.75, 1, 1.25, 1.5, 2]} />;
```

## Common mistakes

- Expecting "smart speed" to skip silences without engine support: the control only emits the choice (`onSmartSpeed`); your player must apply it.
- Setting a `max` above what the media engine supports: browsers limit the rate, usually to 4x.
