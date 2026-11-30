`ThemeToggle` is the smallest possible appearance control: one icon button that cycles through **system → light → dark**
each time it is pressed, showing a monitor, a sun or a moon for the current mode. The choice is saved and applied to the
whole page. Put it in a header and visitors can pick light or dark with a single click.

## When to use

- A compact light / dark switch in a header or a toolbar: **ThemeToggle**.
- Both the mode and a colour theme in one menu: `ThemePicker`.
- A labelled three-way choice in a settings page: build it with `theme()` and `setTheme()` and a `Segmented` or
  `RadioGroup`.
- A preview that shows one mode (a theme editor with a light and a dark sample): give the toggle its own `value`
  and `onChange` (see below).

## How it works

By default the toggle is bound to the app's theme. It reads `theme()`, so its icon follows the mode even when something
else changes it (`setTheme`, a `ThemePicker`, another toggle), and a press calls `theme.set(next)`, which stores the mode
(`localStorage` key `m.theme`), updates `<html data-theme>` and animates through an installed theme wave. The cycle order
is fixed: system, light, dark, and back to system.

With `onChange` given, it becomes a **controlled** control for something that is not the page: it shows `value`
(`"system"` if none) and, when pressed, calls `onChange(next)` with the next mode and does nothing else. The page theme
is not touched, so you can use it to flip one preview between light and dark.

It is an `IconButton`, so it is a normal focusable button with a tooltip. Its accessible name is
built from the current mode: "Light theme — change theme"; the tooltip (`title`) is "Light theme". The strings are
translated with `t`.

## Props

- `value` — the mode to show when you control it: `"system" | "light" | "dark"`, or a signal / function. Used only
  together with `onChange`.
- `onChange` — called with the next mode on every press. When given, the toggle no longer reads or sets the page's theme.
- `class` — extra classes on the button (it always has `m-theme-toggle`).

## Example

```tsx
import { ThemeToggle, ThemePreview, type ThemeMode } from "march/ui";

export function Header() {
  // bound to the page: no props needed
  return <header><h1>Console</h1><ThemeToggle /></header>;
}

export function PreviewCard() {
  // controlled: flips only this preview, the page keeps its mode
  let $mode: ThemeMode = "light";
  return <figure>
    <ThemePreview id="neon" mode={$mode === "system" ? null : $mode} />
    <ThemeToggle value={$mode} onChange={(m) => { $mode = m; }} />
  </figure>;
}
```

## Accessibility and keyboard

A real `<button>`: Tab to it, Enter or Space to press. Its name states the current mode and the action ("Dark theme —
change theme"), so a screen-reader user hears what is active. Icons are decorative. Focus stays on the button after each
press, so repeated presses keep cycling.

## Common mistakes

- Passing `value` without `onChange`: the toggle ignores `value` and shows the page's mode.
- Expecting only two states: the cycle includes "system"; to toggle just light and dark, write your own button with
  `setTheme`.
- Using it where "system" makes no sense (a preview that cannot follow a device): map "system" to a mode yourself, as the
  example does.
