`restyleInstantly(change, options?)` applies a page-wide change of look (a color theme, light / dark, the accent color)
in one step. Without it, every element that has a CSS transition on its color, background or shadow would start its own
transition the moment the theme variables change: on a real page that is hundreds of transitions at once, and the
browser stalls for a few hundred milliseconds while the page fades unevenly. The theme setters (`setTheme`,
`setColorTheme`, `setAccent`) already go through it; you need it when your own code changes the whole page's look.

## When to use

- Your own setting that rewrites theme variables on `<html>` (a "high contrast" switch, a custom brand color picker, a
  font-size scale written as CSS variables): wrap the write in **restyleInstantly**.
- Switching to a built-in theme, light / dark or an accent: call **setColorTheme**, **setTheme** or **setAccent**; they
  use it already.
- A transition around the change (a wave, a fade): register one with **setRestyleTransition** (or `installThemeWave()`
  from `march/motion`); `restyleInstantly` runs it for you.
- A change to one component's look: no need; only page-wide restyles cause the stall.

## How it works

1. It marks the root element with `data-m-restyling`. March's CSS turns transitions off on every element while that
   attribute is present.
2. It runs your `change` function, then reads a computed style of the root, which makes the browser take the new values
   in one style pass while transitions are off.
3. On the next task (`setTimeout(…, 0)`) it removes the attribute, so later hovers and state changes animate normally.

If a transition was registered with `setRestyleTransition` (and `options.transition` is not `false`), steps 1–3 run
inside it: the transition decides when the new look lands (for example inside a View Transition). If that transition
throws or never calls back, your change still runs exactly once. Without a document (server, tests) `change` simply runs.

## Parameters

- `change` — a function that writes the new look (set a class or attribute on `<html>`, write CSS variables, swap a
  stylesheet). It runs exactly once.
- `options.transition` — `false` skips the registered page transition: the change lands at once with transitions off.
  Default: the registered transition, if any, is used.

## Returns

Nothing. The change has been applied (or handed to the registered transition) when it returns.

## Example

```tsx
import { restyleInstantly, Toggle } from "march/ui";

function HighContrastSwitch() {
  let $on = document.documentElement.classList.contains("high-contrast");
  const set = (on: boolean) => {
    $on = on;
    // one style pass, no burst of color transitions across the page
    restyleInstantly(() => document.documentElement.classList.toggle("high-contrast", on));
  };
  return <Toggle value={$on} onChange={(v) => set(!!v)} label="High contrast" />;
}
```

## Common mistakes

- Changing the theme variables directly: every card, button and input fades on its own and the page hitches. Wrap the
  change.
- Doing async work inside `change` (awaiting a stylesheet): transitions are back on by the time it lands. Load first,
  then call `restyleInstantly` with the synchronous switch.
- Wrapping a built-in setter (`restyleInstantly(() => setColorTheme("night"))`): the setter already does it; the outer
  call only adds a second pass.
