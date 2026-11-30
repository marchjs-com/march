`restyleAhead()` is a signal sent to the transition you installed with `setRestyleTransition`: "a page-wide restyle is
about to happen, take your picture of the old look now". The theme setters call it for you; you call it yourself only if
you write a setter of your own that changes the look of the whole page.

## When to use

- You wrote your own page-wide setter (a density switch, a font-size scale written to `<html>`) and want it to take part
  in the theme wave: call `restyleAhead()` first, then change the attribute.
- Using the built-in `setTheme`, `setColorTheme`, `ThemeToggle` or `ThemePicker`: do nothing. They already call it
  whenever the value really changes.
- Installing the transition itself: `setRestyleTransition(fn, prepare)` (or `installThemeWave()` from `march/motion`).

## How it works

`setRestyleTransition(fn, prepare)` stores two things: `fn`, which runs the restyle inside a transition, and optionally
`prepare`. `restyleAhead()` calls `prepare` if one is installed, and does nothing otherwise. Any error thrown by
`prepare` is swallowed: a transition that cannot prepare simply prepares nothing, and the restyle still happens.

Why it exists: a controlled widget (the theme picker) must show the new choice at once, but the page itself may change
later (a colour theme restyles only after its stylesheet has loaded). The transition therefore needs a moment *before*
anything changes to capture the old look (for example the wave's screenshot of the old page and the point the user
clicked). `restyleAhead` is that moment. `setTheme` and `setColorTheme` call it only when the value is actually different;
`setAccent` does not use a transition at all.

It takes no arguments and returns nothing.

## Example

```tsx
import { restyleAhead } from "march/ui";

// a page-wide density setting: "comfortable" | "compact", stored on <html data-density>
export function setDensity(value: "comfortable" | "compact"): void {
  const root = document.documentElement;
  if (root.dataset.density === value) return;
  // 1. tell an installed transition (the theme wave) that a new look is coming
  restyleAhead();
  // 2. change the look
  root.dataset.density = value;
}
```

## Common mistakes

- Calling it after the change: the old look is already gone; the transition has nothing to capture.
- Calling it when nothing changes: the transition may prepare (for example capture a picture) and then never run.
- Expecting it to animate anything by itself: it only notifies; an animation exists only after
  `setRestyleTransition` / `installThemeWave()`.
- Using it for element-level changes: it is meant for changes that restyle the whole page.
