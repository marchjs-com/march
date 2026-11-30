`PRESETS` is the table of March's built-in animations, as plain data. Each entry is `name: [frames, defaultTiming]`:
`fadeUp` is an opacity and `translateY` pair that runs 320 ms with an `expo` easing, `shake` is a seven-step horizontal
wobble, `spin` is an endless rotation. Everything animates only `transform`, `opacity` or `filter`, which browsers can
run on the compositor without layout work.

## When to use

- You want to know what the built-ins are and what timing they bring (this table is the source of truth).
- You build your own list or tooling from them (a Studio picker, a docs page): iterate `Object.keys(PRESETS)`.
- You want to *play* one: call `installPresets()` once, then `animate(el, "fadeUp")`. You rarely read `PRESETS`
  directly in app code.

## How it works

`PRESETS` is a constant; importing it registers nothing. `installPresets()` walks it and calls
`keyframes(name, frames, defaults)` for each entry, so the names become playable and appear in `keyframeNames()` and
`keyframesCss()` (as `.m-anim-fadeUp` classes). Apps that never call `installPresets()` do not ship the registrations.
The type `PresetName` is the union of the keys.

The built-ins: `fadeIn`, `fadeOut`, `fadeUp`, `fadeDown`, `slideInStart`, `slideInEnd` (a `translateX` from the inline
start and end; on a right-to-left element they play each other's frames, see `mirror` in `keyframes`), `zoomIn`, `zoomOut`, `pop` (spring), `blurIn`, `flipIn`, `bounceIn`, `shake`, and the looping
`pulse`, `heartbeat`, `spin`, `float` (`iterations: Infinity`).

## Example

```ts
import { PRESETS, installPresets, animate, preset, type PresetName } from "march/motion";

installPresets();

// read the default timing of a built-in
const [, timing] = PRESETS.fadeUp;      // { duration: 320, easing: "expo" }

// list them, e.g. for a picker
const names = Object.keys(PRESETS) as PresetName[];

// play one, then derive your own variant with different timing
animate(cardEl, "fadeUp");
preset("fadeUpSlow", "fadeUp", { duration: 700 });
```

## Common mistakes

- Playing a name before `installPresets()`: `animate` throws `unknown keyframes`.
- Mutating `PRESETS`: it is `as const`; derive variants with `preset()` instead.
- Looping presets (`pulse`, `spin`, `float`) never finish; stop them with the returned Playback's `cancel()`.
