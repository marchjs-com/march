# EffectChain

An ordered rack of audio effects (march/afx) or video filters (march/vfx), one row per step: drag a row by its grip
(or move it with the arrow buttons) to reorder, switch a step off (bypass), set its dry / wet, and open it to edit its
params in an EffectPanel. The add menu lists every loaded effect of the kind grouped by family with a description under
each; the presets menu applies ready-made chains (march/afx/presets has VOICE_PRESETS and MASTERING_PRESETS in this
shape), saves your own on the device and the copy button puts the chain on the clipboard as JSON. A / B keeps two
versions to switch between, and audio dynamics rows draw their gain reduction live. The value is the chain itself:
plain JSON, ready for `effectChain()` (march/afx) or `videoFx()` (march/vfx).

```tsx
<EffectChain kind="audio" bind:value={$fx} chain={running} presets={VOICE_PRESETS} storageKey="my-voice-presets" />
```

The add menu offers the types whose modules are loaded (each effect registers itself on import). Import the ones you
want to offer, or give the list with `types`:

```tsx
import "march/afx/effects/compressor";
import "march/afx/effects/eq";
import "march/afx/effects/reverb";

let $fx = [];
const ctx = new AudioContext();
const chain = effectChain(ctx, { input, output: ctx.destination, effects: () => $fx });   // follows the JSON

<EffectChain kind="audio" bind:value={$fx} chain={chain} />
<EffectChain kind="video" bind:value={$filters} types={["vhs", "crt", "lut"]} ab={false} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` / `bind:value` | `FxStep[]` | `[]` | the chain: `[{ type, params, id?, on?, mix? }]`; steps without an `id` get one |
| `kind` | `"audio"` / `"video"` | `"audio"` | which engine the steps belong to (march/afx or march/vfx) |
| `types` | `string[]` | every loaded type | the types the add menu offers |
| `chain` | `{ reduction(id) }` | — | the running `effectChain()`: dynamics rows draw its gain reduction |
| `presets` | `FxPreset[]` | — | ready-made chains `{ label, desc?, chain }` in the presets menu |
| `storageKey` | string | — | saves your own presets on this device under this key (the menu gets "Save as preset") |
| `ab` | boolean | `true` | A / B: two versions, a segmented switch and a copy-across button |
| `add` | boolean | `true` | the add menu |
| `mix` | boolean | `true` | the dry / wet slider of each row |
| `bypass` | boolean | `true` | the on / off switch of each row |
| `meters` | boolean | `true` | gain-reduction meters on audio dynamics rows (needs `chain`) |
| `panel` | boolean | `true` | the EffectPanel under the open row |
| `open` | string / null | the first row | the id of the row open at first |
| `onOpen` | `(id \| null) => void` | — | a row opened or closed |
| `onAb` | `(side) => void` | — | the A / B side changed |
| `labels` | `{ title, add, empty, presets, save, saved, copy, copied, bypass, mix, a, b, copyAb, effect(type) }` | English through t`` | every text; `effect(type)` names a step |
| `motion` | boolean | `true` | rows rise in and slide out, panels open, meters move; `false` (or reduced motion): they jump |
| `disabled`, `readonly` | boolean | `false` | nothing can be changed |
| `class`, `onChange` | | — | `onChange(chain)` gets the new list |

A flashing video filter (strobe, flicker, glitch…) is marked with ⚡ beside its family: VideoFx watches and softens it
(see VideoFx).

## Accessibility

The rack is an ordered list named "Effects" (or "Filters"). Each row's title is a button with `aria-expanded` that
opens its panel (a region named after the effect); Enter and Space toggle it. The row tools are buttons with their own
names (move up, move down, remove; the drag grip also works from the keyboard through the arrow buttons). The bypass
switch and the dry / wet slider are named after their step ("On: Compressor", "Dry / wet: Compressor", the slider says
"40%"). The gain-reduction meter is an image named "Gain reduction"; it is decorative motion and stops off screen.
Reduced motion: rows and panels appear without movement.

## Composed of

EffectPanel (the open row), RowTools (drag, up, down, remove), Toggle (bypass), Slider (dry / wet), Segmented (A / B),
Menu (add, presets), Button (row title, copy across), CopyButton (JSON).
