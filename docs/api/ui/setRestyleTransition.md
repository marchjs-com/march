`setRestyleTransition(fn, prepare?)` lets you wrap an animation around every page-wide restyle: switching the light /
dark mode, the colour theme or (through `restyleAhead`) your own setters. Out of the box a restyle lands in one step; with
a transition installed it can instead ripple out from the button the user pressed, cross-fade, and so on.
`installThemeWave()` from `march/motion` is the ready-made one and calls this function for you.

## When to use

- You want the theme wave: call `installThemeWave()` from `march/motion`; it uses `setRestyleTransition` internally.
- You want your own effect (a View Transition cross-fade, a curtain): install it here.
- Removing the effect again: call the function that `setRestyleTransition` returned, or pass `null`.
- Playing a transition around changes that are *not* page-wide: use the motion helpers directly.

## How it works

March keeps one transition at a time, in a tiny module that both the theme code and `march/motion` import (neither
imports the other). When `setTheme`, `setColorTheme` or another setter restyles the page, it hands the actual change to
your `fn` as `apply`:

```ts
fn((apply) => { ... apply(); ... })
```

`fn` must call `apply` **exactly once**, now or later (for example inside `document.startViewTransition(apply)`). `apply`
writes the new `data-theme` / `data-m-theme` attribute while CSS transitions are switched off for one style pass, so
hundreds of elements do not start their own transitions. If `fn` throws, the change is still applied, so a broken
transition never loses a theme switch. `setAccent` bypasses the transition on purpose (an accent change lands at once).

`prepare` is optional and runs earlier: at the moment a setter learns that the choice will change, before it changes
anything (see `restyleAhead`). Use it to take a snapshot of the old look; the new look may arrive later, for example once
a colour theme's stylesheet has loaded. Errors in `prepare` are swallowed.

## Parameters

- `fn` — `(apply: () => void) => void`, or `null` to remove the transition.
- `prepare` — `() => void`, optional; ignored when `fn` is `null`.

## Returns

A function that removes this transition; it does nothing if a newer transition was installed since.

## Example

```ts
import { setRestyleTransition } from "march/ui";

// a cross-fade with the browser's View Transitions, where available
const off = setRestyleTransition((apply) => {
  if (!document.startViewTransition) { apply(); return; }
  document.startViewTransition(apply);
});

// later, for example in tests or when the user prefers reduced motion
if (matchMedia("(prefers-reduced-motion: reduce)").matches) off();
```

## Common mistakes

- Never calling `apply` (or calling it twice): the theme would never change; March guards the double call, not the miss.
- Doing slow work before `apply`: the page waits; the user sees nothing happen.
- Installing a second transition and expecting both: the new one replaces the old.
- Ignoring reduced motion: honour `prefers-reduced-motion`, or leave the wave off.
