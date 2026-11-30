`theme` is the app's light / dark / system preference as a reactive value. Call it, `theme()`, to read the current
choice (`"system"`, `"light"` or `"dark"`); call `theme.set("dark")` to change it. It is a function with two extra
members, not a plain signal object, and it is stored and applied for you.

## When to use

- A control must show which mode is chosen (a selected radio, a label "Dark"): read **theme()**.
- You need the real result after "system" has been resolved (to pick a chart palette): `resolvedTheme()`.
- Setting it: `theme.set(mode)` or its alias `setTheme(mode)`.
- Reading the mode once without subscribing (in an event handler): `theme.peek()`.
- Which colour theme (Cream, Neon…) is active: `colorTheme()`, a different value.

## How it works

`theme` has three parts:

- `theme()` returns the mode and **subscribes** the surrounding effect, computed value or reactive prop to it, so it
  re-runs when the user changes the theme.
- `theme.peek()` returns the same value without subscribing.
- `theme.set(mode)` persists and applies a mode, exactly as `setTheme` does: it stores the string under
  `localStorage["m.theme"]`, sets or removes `data-theme` on `<html>` and lets an installed theme wave animate. An unknown
  mode throws.

The initial value is read from storage when the module loads (default `"system"`), so the very first render already
knows the visitor's choice. With `"system"` no attribute is written and the browser's `prefers-color-scheme` decides in
CSS; `theme()` still says `"system"`: use `resolvedTheme()` for light or dark.

## Returns

`theme()` and `theme.peek()` return `"system" | "light" | "dark"`. `theme.set(mode)` returns the mode.

## Example

```tsx
import { theme, setTheme, type ThemeMode } from "march/ui";

const modes: ThemeMode[] = ["system", "light", "dark"];

export function AppearanceLabel() {
  return <div>
    {/* re-renders only this text when the mode changes */}
    <p>Appearance: <strong>{() => theme()}</strong></p>
    <Button on:click={() => {
      // read once, without subscribing, inside an event handler
      const next = modes[(modes.indexOf(theme.peek()) + 1) % modes.length]!;
      theme.set(next);
    }}>Next mode</Button>
  </div>;
}
```

## Common mistakes

- Reading `theme()` once at the top of a component and using the result in JSX: it does not update; wrap it in a
  function (`{() => theme()}`).
- Comparing `theme() === "dark"` to decide whether the page is dark: with `"system"` it is false even on a dark device.
  Use `resolvedTheme()`.
- Assigning (`theme = "dark"`): it is not a variable; call `theme.set("dark")`.
- Expecting `theme()` to know the colour theme: that is `colorTheme()`.
