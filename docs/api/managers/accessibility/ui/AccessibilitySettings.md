`AccessibilitySettings` is a ready-made settings form where people choose how the app looks and moves for them: less
animation, bigger text, higher contrast, underlined links, wider text spacing, a stronger focus ring. Every control
writes to the accessibility manager (`a11y`), so the change applies to the whole app the moment it is made and is
remembered on that device.

## When to use

- A "Settings" or "Accessibility" page that should contain these options inline: **`<AccessibilitySettings />`**.
- The same options in a pop-up opened from a menu or a footer link: call **`openAccessibilityPanel()`**, which puts this
  component in a dialog.
- Reading or changing the preferences from code (a keyboard shortcut for bigger text): use `a11y.prefs()` and
  `a11y.set()` from `march/managers/accessibility`.

## How it works

It is the inline `AccessibilityPanel` (march/app) without its preview card (`hide: ["preview"]`). It keeps no state
of its own: every control reads `a11y.prefs()` and writes with `a11y.set(...)`, so several copies on screen, or a
change made in another tab, stay in sync. The groups: Text (text size 85-200%, line height, letter spacing, the
easy-to-read font, text spacing), Colour (higher contrast, colour-vision filters), Reading (reading ruler, big pointer,
highlighted links, strong focus ring), Motion (stop animations) and Speech (read aloud). Labels go through `t()` and a
Turkish catalogue is registered, so they follow the app language.

The preferences are stored in `localStorage` (key `m.a11y`, configurable) and applied as attributes on `<html>`, a root
font size and the motion engine's reduced-motion override.

## Parameters

`props` (optional): AccessibilityPanel's props except `view` (`hide`, `sections`, `font`, `speak`, `labels`…).

## Returns

The inline panel (`.m-a11y-panel`).

## Example

```tsx
import { lazy } from "march/lazy";

// The module is lazy on purpose: it loads only when this page is opened
const AccessibilitySettings = lazy(() => import("march/managers/accessibility/ui").then((m) => m.AccessibilitySettings));

function SettingsPage() {
  return (
    <section>
      <h2>Accessibility</h2>
      <AccessibilitySettings />
    </section>
  );
}
```

## Common mistakes

- Importing it eagerly into the entry bundle: it pulls in Dialog, Slider and the form controls; load it with `lazy`.
- Passing defaults or the storage key as props: they are set with `configureA11y` (the manager), not here.
