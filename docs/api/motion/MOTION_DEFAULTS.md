`MOTION_DEFAULTS` is the object holding the animation engine's factory settings: the values `motion.config()` starts
with before the user or your code changes anything, and the ones `motion.reset()` returns to. It is a read-only
reference for "what is normal here", useful for settings screens that show a default, for tests, and for restoring one
field.

## When to use

- Show or restore a default in a settings UI (`value={MOTION_DEFAULTS.duration}`): **MOTION_DEFAULTS**.
- Read the settings that are in effect now: `motion.config()` (current), not this.
- Change a setting: `motion.config({ ... })`, never by editing this object.
- Restore everything: `motion.reset()`.

## How it works

It is an object of the `MotionSettings` type, the same shape `motion.config()` returns:

| Key | Default | Meaning |
|---|---|---|
| `speed` | `1` | global speed multiplier (1 = normal, 0.5 = half) |
| `reduce` | `"system"` | follow the OS `prefers-reduced-motion`; `"reduce"` or `"full"` override |
| `duration` | `240` | default duration in ms for animations that give none |
| `easing` | `"out"` | default easing |
| `slowMo` | `1` | debug slow-down factor (0.1 = ten times slower) |
| `character` | `"default"` | motion character: `"default"`, `"calm"`, `"lively"` or your own |

On start, the engine reads a saved record (`localStorage`, key `m-motion`) if there is one and cleans it against these
defaults; every missing or invalid field falls back to the value here, and `motion.reset()` returns to them. The current
settings are a separate copy, so changing the current settings never touches this object. It is frozen
(`Object.freeze`): writing a field throws in strict code (every module) and does nothing elsewhere, so a reset or a bad
saved value always falls back to these values.

## Returns

A frozen `Readonly<MotionSettings>` object.

## Example

```ts
import { MOTION_DEFAULTS, motion } from "march/motion";

// reset only the speed, keep everything else the user chose
motion.config({ speed: MOTION_DEFAULTS.speed });

// show "(default 240 ms)" next to a duration control
const hint = `default ${MOTION_DEFAULTS.duration} ms`;

// has the user changed anything from the factory feel?
const changed = Object.entries(MOTION_DEFAULTS).some(([k, v]) => (motion.config() as Record<string, unknown>)[k] !== v);
```

## Common mistakes

- Assigning to its fields to "change the defaults": the object is frozen, so it throws a `TypeError`. Use
  `motion.config`.
- Reading it to know the active duration: it is the factory value; the user's saved choice lives in `motion.config()`.
