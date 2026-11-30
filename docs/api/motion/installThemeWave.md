`installThemeWave(options)` makes every **page-wide restyle** arrive as a wave instead of a hard cut. When someone
switches light / dark, picks a colour theme or changes the accent, the new look grows from the point they pressed, or
is painted over the old one. Call it once at startup and `ThemeToggle`, `ThemeMenu`, `ThemePicker`, `AccentPicker` and
your own `setTheme()` / `setColorTheme()` / `setAccent()` calls all get the effect, with no change to those components.

## When to use

- You want a signature moment on theme change, app-wide: `installThemeWave()`, or with a shape,
  `installThemeWave({ shape: "drip" })`.
- One restyle only, with a chosen origin: `themeWave(() => setColorTheme("aurora"), { origin: button })`; no install is
  needed.
- No effect wanted: simply do not call it.

## How it works

It hooks into the restyle path of `march/ui` (`setRestyleTransition`): each time a theme setter runs, the change is
wrapped in `themeWave(apply, options)`. It also remembers the **last press** so the wave can start there: pointer
presses record their position, and Enter or Space on a focused control records that control's centre. A press counts
for 5 seconds (a theme's stylesheet may still be loading when the choice is made); a change without a recent press
starts at the top centre.

Shapes (`options.shape`):

- `"circle"` (default): a circle of the new look grows from the press point (View Transitions plus a clip-path
  animation). 700 ms by default.
- `"drip"`: time slows to a stop, the screen is taken as a picture, the page takes its new look behind it and paint runs
  down eating the picture away. Without View Transitions it is painted on like the next three. 1500 ms.
- `"spray"`, `"sweep"`, `"splat"`: the page takes the new look at once and stays usable while a passive copy in the old
  look is painted away (a nozzle in strokes; row by row; patches bursting from the press). 1600 ms. These load their
  code lazily, the first time.

The change simply lands at once with reduced motion, while motion is paused, or where the browser lacks the needed
feature (View Transitions for the circle, mask compositing for painted shapes).

## Parameters

`options` (all optional; no `origin`, it is taken from the last press):

- `shape` (`"circle" | "drip" | "spray" | "sweep" | "splat"`, default `"circle"`).
- `duration` (ms): overrides the default of the shape.
- `easing` (CSS easing, circle only): default is a fast start with a soft landing.
- `worklet` (string): address of `spray-worklet.js` on your own origin (from `march/src/motion/`); with it "spray"
  draws thousands of fine specks, without it, or where CSS Paint is missing, soft spots.

## Returns

`() => void`: turns the wave off and removes its listeners; theme changes are instant again.

## Example

```ts
import { installThemeWave } from "march/motion";

// main.ts, once at startup: every theme or accent change now ripples out from the click
const off = installThemeWave({ shape: "circle", duration: 600 });

// Later, if a user setting says "no effects":
// off();
```

## Common mistakes

- Expecting two waves from two calls: installing again replaces the previous wave and removes its document
  listeners, so only the latest options apply. The earlier call's returned function becomes a no-op and cannot remove
  the new wave.
- Expecting a custom `origin` here: only `themeWave()` takes `origin`; the install uses the last press.
- Using `"spray"` with a `worklet` URL from another origin: it must be served from your own origin.
