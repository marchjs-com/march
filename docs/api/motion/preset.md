`preset` gives an existing set of named keyframes a new name and different default timing. The frames (what moves) stay
the same; only the duration, easing, delay, iterations and so on change. It is how you build your own vocabulary on top
of the built-in animations: "modalIn" can be `zoomIn` with a quick spring, "toastIn" can be `fadeUp` slowed down, and
every place in the app that plays `"modalIn"` stays consistent.

## When to use

- You use the same animation with the same timing in many places and want one name for it: **preset**.
- You need new frames (a different movement, not just different timing): register them with
  `keyframes(name, frames, defaults)` instead.
- A one-off animation: pass the timing straight to `animate(el, "zoomIn", { duration: 180 })`; no preset needed.

## How it works

`preset` stores `{ name, use, defaults }` in the same registry as `keyframes()`. Nothing is copied: when you play the
name, the engine looks up the keyframes called `use` and merges the preset's timing over theirs (`getKeyframes`). So if
`use` is itself a preset, it resolves through the chain, and if `use` is not registered the name resolves to nothing
and `animate` throws `unknown keyframes`. The built-in frames (`zoomIn`, `fadeUp`, `pop` …) exist only after
`installPresets()` ran; register yours after it.

A preset is also exported to CSS by `keyframesCss()`: it becomes a `.m-anim-<name>` class that uses the base
keyframes with your timing.

## Parameters

- `name` — the new name. Registering an existing name replaces it.
- `use` — the name of the keyframes (or preset) whose frames are reused.
- `defaults` — a `Timing`: `duration` (ms), `delay`, `endDelay`, `easing` (name, function or spring), `iterations`
  (`Infinity` allowed), `direction`, `fill`. Everything omitted comes from `use`.

## Returns

Nothing (`void`). Play it by name.

## Example

```ts
import { installPresets, preset, animate } from "march/motion";

installPresets();
// the same frames as zoomIn, shorter and springier
preset("modalIn", "zoomIn", { duration: 180, easing: "spring" });
// fadeUp, but slow and with a delay, for onboarding steps
preset("stepIn", "fadeUp", { duration: 600, delay: 120 });

animate(dialogEl, "modalIn");
// a call-site option still wins over the preset's default
animate(stepEl, "stepIn", { delay: 0 });
```

## Common mistakes

- Registering a preset before `installPresets()` and then playing it: the base frames are missing, so it fails.
- Expecting `preset` to change frames: it only changes timing.
- Reusing a built-in name (`"pop"`): it replaces the built-in everywhere.
