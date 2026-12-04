`AccessibilityPanel` is the panel where people set how the app reads, looks and moves for them: text size, line height,
letter spacing, an easy-to-read font, more contrast, colour-vision filters, a reading ruler, a big pointer, highlighted
links, a strong focus ring, stopping animations and reading aloud, with a live preview and "Reset all". Every control
writes to the accessibility manager (`a11y`), so a change applies to the whole app at once and is remembered on that
device. The same component is `march/app`'s AccessibilityPanel; this subpath loads it lazily with the older names.

## When to use

- A button in the top bar that opens the settings next to it: **`<AccessibilityPanel />`** (a popover).
- A side sheet that leaves the page usable while people try things: `<AccessibilityPanel view="drawer" />`.
- A settings page: `<AccessibilityPanel view="inline" />` (or `<AccessibilitySettings />`, the same without the preview).
- Only some options: `hide={["speak", "bigCursor"]}` or `sections={["text", "color"]}`.

## How it works

The panel keeps no state of its own: every control reads `a11y.prefs()` and writes with `a11y.set(...)`, so several
copies, or a change made in another tab, stay in sync. The groups are Text (size, line height, letter spacing, readable
font, text spacing), Colour (contrast, colour filter with preview cards), Reading (ruler, big pointer, links, focus
ring), Motion (stop animations) and Speech (read the page or the selection through the browser's voice, or your own
`speak`). The popover and the drawer are non-modal, so the page behind changes while the panel is open.

## Parameters

`props: AccessibilityPanelProps` — `view`, `sections`, `hide`, `font`, `speak`, `stopSpeaking`, `readTarget`,
`onChange`, `motion`, `trigger`, `open`, `onOpenChange`, `placement`, `side`, `labels`, `children`, `class` (see the
component's page for each).

## Returns

The panel's element (popover with its button, drawer with its button, or the inline panel).

## Example

```tsx
import { lazy } from "march/lazy";

// load the panel when the top bar is drawn, not with the entry
const AccessibilityPanel = lazy(() => import("march/managers/accessibility/ui"), { pick: "AccessibilityPanel" });

function TopBar() {
  return <header class="top-bar"><Logo /><AccessibilityPanel view="drawer" hide={["speak"]} /></header>;
}
```

## Common mistakes

- Importing it eagerly into the entry bundle: it brings Popover, Drawer, Slider and the toggles; load it lazily.
- Keeping a copy of the preferences in your own state: read `a11y.prefs()` (it is reactive) instead.
- Expecting a Save button: every change is applied and saved at once; "Reset all" undoes them.
