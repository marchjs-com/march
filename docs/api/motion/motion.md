`motion` is the control panel of March's animation engine. One object with which you change how every animation in the
app behaves, at once: play them at half speed, pause everything, force "reduced motion" on or off, change the default
duration and easing, or give the whole app a calmer or livelier "character". It affects JS animations
(`animate`, timelines, springs), canvas and WebGL scenes, and plain CSS animations and transitions alike, and it saves
the settings in the browser so the user's choice survives a reload.

You use it to build a settings screen ("Reduce animations", a speed slider), a debug tool (slow motion to inspect a
transition), or to apply a brand-wide feel from a theme.

## When to use

- A "Pause animations" button or a speed control for the user: **motion**.
- Slowing everything down to look at a transition while developing: `motion.config({ slowMo: 0.1 })`.
- Making one animation slower or faster: the options of that `animate()` (`duration`, `easing`), not this.
- Adding your own keyframes, easings, presets or characters: **defineMotion**.
- Reading whether the user prefers reduced motion in your own code: `motion.reduced()`.

## How it works

The engine keeps one settings object and one "paused" flag. Every animation reads them: JS animations measure their time
with the shared clock, which is multiplied by `speed` and `slowMo` and stops when paused; native (Web Animations)
animations get their playback rate set to the same factor and are paused with it; the CSS control also reaches
stylesheet animations and transitions. When you change a setting, running animations follow immediately.

The settings are (see **MOTION_DEFAULTS** for the starting values):

- `speed` - global speed multiplier, 0.01 to 20. `0.5` is half speed.
- `reduce` - `"system"` follows the operating system's `prefers-reduced-motion`; `"reduce"` forces reduced motion on;
  `"full"` forces it off. With reduced motion on, `animate()` jumps straight to its end state (animations marked
  `essential` keep running).
- `duration` - default duration in ms (0 to 60000) for animations that do not give their own.
- `easing` - default easing name, token or CSS easing.
- `slowMo` - a debugging slow-down, 0.01 to 1; `0.1` runs ten times slower. It multiplies with `speed`.
- `character` - `"default"`, `"calm"` (durations x1.35, `"in-out"` easing) or `"lively"` (durations x0.85, springy
  easing), or one added with `defineMotion({ characters })`. A character's easing applies only while `easing` is still the
  default.

Pause is separate from the settings: it is not saved, so a reload starts playing again.

Values out of range are clamped; a wrong type is ignored and the current value is kept.

## Members

- `motion.config(patch?, options?)` - with no argument returns the current settings; with a partial object changes them,
  saves them (unless `{ persist: false }`) and returns the new settings.
- `motion.settings()` - the settings as a reactive read: use it inside markup, an effect or a computed.
- `motion.reset()` - back to the defaults, and the saved record is removed.
- `motion.paused()` / `motion.reduced()` - reactive booleans.
- `motion.pauseAll()`, `motion.resumeAll()`, `motion.togglePause()` (returns the new paused state).
- `motion.now.paused()` / `motion.now.reduced()` - the same values without reactive tracking, for hot code such as a frame
  loop.

## Example

```tsx
import { motion } from "march/motion";

function MotionSettings() {
  return <section>
    <label>
      Speed
      <input type="range" min="0.25" max="2" step="0.25" value={motion.settings().speed}
        on:input={(e) => motion.config({ speed: Number((e.currentTarget as HTMLInputElement).value) })} />
    </label>
    <label>
      <input type="checkbox" checked={motion.reduced()}
        on:change={(e) => motion.config({ reduce: (e.currentTarget as HTMLInputElement).checked ? "reduce" : "system" })} />
      Reduce animations
    </label>
    <button on:click={() => motion.togglePause()}>{motion.paused() ? "Play" : "Pause"} animations</button>
    <button on:click={() => motion.config({ character: "calm" }, { persist: false })}>Try calm feel</button>
  </section>;
}
```

## Common mistakes

- Treating pause as saved: it is not; only the settings object is stored.
- Changing `reduce` to `"full"` globally to make demos look good: that overrides users who asked their system for less
  motion. Keep `"system"` unless the user chooses.
- Calling `motion.config()` to read inside markup and expecting updates: use `motion.settings()` (the reactive read).
- Setting `speed: 0` to stop: it is clamped to 0.01; use `pauseAll()`.
