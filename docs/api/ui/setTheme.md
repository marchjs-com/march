`setTheme(mode)` chooses between light, dark and "follow my device" for the whole app and remembers the choice. It is
the same function as `theme.set` (a shorter name for code that only sets), and it is what `ThemeToggle` and
`ThemePicker` call when the user presses them.

## When to use

- Your own control (a settings radio, a keyboard shortcut, a "dark mode" switch) sets the mode: **setTheme**.
- Reading the current choice reactively: `theme()`; the real light / dark after resolving "system": `resolvedTheme()`.
- A ready button that cycles the modes: `<ThemeToggle />`; a menu with colour themes too: `<ThemePicker />`.
- Another colour palette (Cream, Neon, …): that is `setColorTheme`; it works inside either mode.

## How it works

The mode is one of three strings: `"system"` (follow the operating system), `"light"` or `"dark"`. The first time
`march/ui` loads it reads the saved choice from `localStorage` under `m.theme` (a plain string) and applies it, so a
returning visitor sees their choice immediately; with nothing saved the mode is `"system"`.

A call to `setTheme(v)`:

1. throws `March: theme must be one of system, light, dark.` for anything else (it is the one setter that does not
   quietly fall back);
2. when the value really changes, calls `restyleAhead()` so an installed theme wave can prepare;
3. sets the reactive `theme` signal, stores the string in `localStorage`, and writes the attribute: `data-theme="dark"` /
   `"light"` on `<html>`, or removes it for `"system"` so the CSS `prefers-color-scheme` rules decide;
4. lands the change in one style pass with transitions off (see `restyleInstantly`), so a big page does not stall.

Components never check the mode in code: their colours are CSS variables that the attribute switches.

## Parameters

- `mode` — `"system"`, `"light"` or `"dark"`.

## Returns

The mode that was set.

## Example

```tsx
import { setTheme, theme, key } from "march/ui";

// a settings control and a shortcut that both set the mode
export function AppearanceSetting() {
  key("mod+shift+l", () => setTheme(theme() === "dark" ? "light" : "dark"), { description: "Toggle dark mode" });

  return <div role="radiogroup" aria-label="Appearance">
    <For each={() => ["system", "light", "dark"] as const}>
      {(m) => <Button
        variant="secondary"
        pressed={() => theme() === m()}
        on:click={() => setTheme(m())}>
        {m()}
      </Button>}
    </For>
  </div>;
}
```

## Common mistakes

- Passing a boolean (`setTheme(true)`) or a different spelling (`"Dark"`): it throws.
- Writing `data-theme` on `<html>` yourself: it skips the signal, the storage and the transition.
- Calling it at module level on the server: without `document` and storage it still updates the signal, but nothing is
  applied or saved.
- Expecting `setTheme("system")` to make the app match the OS only once: it follows it, because the attribute is removed
  and CSS decides.
