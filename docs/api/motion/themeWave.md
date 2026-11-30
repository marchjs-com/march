`themeWave(change, options)` runs a page-wide restyle (switching dark and light, a colour theme or the accent colour) as a
visible wave instead of an instant flip. The new look grows from the point the visitor pressed, like ink spreading, or
is painted on by one of several brush shapes. You hand it a function that performs the change; it wraps that function
in the transition and returns a promise that resolves when the wave is over.

## When to use

- A one-off, hand-written restyle that you trigger yourself: `themeWave(() => setTheme("dark"), { origin: button })`.
- Every theme change in the app, including the built-in ThemeToggle, ThemeMenu, ThemePicker and AccentPicker: call
  `installThemeWave()` once at startup instead; it routes `setTheme`, `setColorTheme` and `setAccent` through a wave and
  remembers where the last click, tap or key press happened.
- Animating just one element's colours: use a normal animation or a CSS transition; this affects the whole page.

## How it works

`change` is the function that actually changes the look. It must restyle the page synchronously (set a theme, change a
class or a variable). What happens around it depends on `shape`:

- `"circle"` (default): uses the browser's View Transitions. The page is photographed, `change` runs, and a circle of the
  new look grows from `origin` to the farthest corner of the screen (700 ms, a fast start with a soft landing). While it
  runs the attribute `data-m-wave` is set on the root element, so your CSS can adjust.
- `"drip"`: time slows down and stops, the screen is taken as a picture, the page takes its new look behind the
  picture, and paint eats the picture away from the top downward (1500 ms). Browsers without View Transitions paint the
  live page instead.
- `"spray"`, `"sweep"`, `"splat"` (and `"drip"` as the fallback): painted on. The page takes the new look at once and
  stays usable, while a passive copy of the old look above it is painted away: a nozzle in strokes (`spray`), a sweep row
  by row (`sweep`), patches bursting from the pressed point (`splat`). Default 1600 ms. The code for these shapes is a
  separate part that loads the first time it is needed.

When the browser lacks the needed feature (View Transitions for the circle, mask compositing for the painted shapes),
when the visitor prefers reduced motion, or while "pause all" is on, `change` simply runs and the new look appears at
once. Overlapping waves are handled; the `data-m-wave` attribute is removed after the last one.

## Parameters

- `change` - the function that applies the new look.
- `options.origin` - where the circle (and the splat) starts: a viewport point `{ x, y }`, an element (its centre) or
  nothing (the top centre of the screen).
- `options.shape` - `"circle"` (default), `"drip"`, `"spray"`, `"sweep"` or `"splat"`.
- `options.duration` - in milliseconds. Default 700 for the circle, 1500 for the drip, 1600 for the other painted shapes.
- `options.worklet` - for `"spray"`: the address of `spray-worklet.js` on your own origin (copy it from `march/src/motion/`).
  With it the spray draws thousands of fine specks; without it, or where CSS Paint is missing, it sprays soft spots.
- `options.easing` - a CSS easing for the circle. Default a fast start with a soft landing.
- A third argument exists for the internals of `installThemeWave`; do not pass it yourself.

## Returns

A promise that resolves when the wave has finished (or at once when there is no animation).

## Example

```tsx
import { themeWave } from "march/motion";
import { setTheme } from "march/ui";

function DarkModeButton() {
  let button!: HTMLButtonElement;
  // The circle starts from the middle of the button that was pressed.
  const dark = () => themeWave(() => setTheme("dark"), { origin: button });
  return <button bind:this={button} on:click={dark}>Dark mode</button>;
}
```

## Common mistakes

- Doing the change asynchronously after returning from `change`: the transition has already taken its picture. Apply
  the change inside the function.
- Using both `installThemeWave()` and `themeWave()` around the same `setTheme` call: you get a wave inside a wave. Pick
  one.
- Pointing `worklet` at another origin: the file is meant to be served from your own origin (copied from `march/src/motion/`).
- Expecting the spray worklet to be required; without it the shape still works, only with softer spots.
