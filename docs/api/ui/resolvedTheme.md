`resolvedTheme()` answers "is the page light or dark right now?" with exactly `"light"` or `"dark"`. The saved theme
preference (`theme()`) has three values, and one of them is `"system"`, which means "follow the operating system".
`resolvedTheme` turns that into the real answer.

## When to use

- A component must pick something that CSS cannot (a chart library's palette, a map style, a canvas colour, an image
  variant): read `resolvedTheme()`.
- You want to know the user's *choice* (to show which button is selected): read `theme()` instead; it returns `"system"`
  as such.
- Styling with colours: do not branch in code, use the theme tokens in CSS (`var(--m-bg)` …); they already follow the
  mode.

## How it works

It reads the preference signal `theme()`. When that is `"light"` or `"dark"`, it returns it. When it is `"system"`, it
asks the browser `matchMedia("(prefers-color-scheme: dark)")` once, at call time, and returns `"dark"` or `"light"`
(`"light"` where `matchMedia` does not exist, as on a server).

Because it reads the preference signal, calling it inside an effect, a computed value or a reactive prop **re-runs when the
user changes the theme** with `setTheme`, `ThemeToggle` or `ThemePicker`. It does **not** re-run when the operating
system flips between light and dark while the preference is `"system"`: the media query result is not tracked. If you need
that, listen to the media query yourself and call a signal's `set`.

## Returns

`"light" | "dark"`.

## Example

```tsx
import { resolvedTheme } from "march/ui";

// the palette of a chart library that takes colours as plain strings
function Revenue(props: { data: number[] }) {
  const palette = () => (resolvedTheme() === "dark"
    ? { line: "#7aa2ff", grid: "#2a2f3a" }
    : { line: "#2457d6", grid: "#e6e8ee" });
  // the prop is a function: it is read again whenever the theme changes
  return <LineChart data={props.data} lineColor={() => palette().line} gridColor={() => palette().grid} />;
}
```

## Common mistakes

- Calling it once at module level (`const mode = resolvedTheme()`): the value is frozen; call it where it is read.
- Using it to decide whether the "system" button is selected: it never returns `"system"`.
- Expecting live updates from an OS change: see above, they are not tracked.
- Reading `document.documentElement.dataset.theme` instead: that attribute is absent while the preference is
  `"system"`.
