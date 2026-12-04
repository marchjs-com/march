# AccessibilityPanel

The user's own accessibility settings in one panel, kept and applied app-wide by the accessibility manager
(`march/managers/accessibility`): text size, line height, letter spacing, an easy-to-read font, more contrast,
colour-vision filters (protanopia, deuteranopia, tritanopia, grey, more contrast), a reading ruler that follows the
pointer and the focus, a big pointer, highlighted links, a strong focus ring, stopping animations and reading aloud.
A live preview card shows each change at once, "Reset all" puts everything back. It opens from an IconButton as a
popover or a side drawer (non-modal: the page behind changes while you go), or sits inline on a settings page.

```tsx
<AccessibilityPanel />                                          // the button for a top bar
<AccessibilityPanel view="drawer" side="start" />
<AccessibilityPanel view="inline" hide={["speak", "bigCursor"]} sections={["text", "color"]} />
<AccessibilityPanel font={{ family: "Lexend, sans-serif", url: "/fonts/lexend.css" }} speak={(text) => myVoice.say(text)} />
```

The settings are the manager's (`a11y.prefs()`, `a11y.set()`), saved on this device and applied to `<html>`; the
panel only shows them. `march/managers/accessibility/ui` keeps the older names on top of it:
`<AccessibilitySettings />` (the panel inline without its preview) and `openAccessibilityPanel()` (in a Dialog).

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `view` | `popover` `drawer` `inline` | `popover` | `drawer`: a side sheet; the page stays usable |
| `sections` | `("text" \| "color" \| "reading" \| "motion" \| "speech")[]` | all five | the groups and their order |
| `hide` | part names | — | leave out controls: `preview`, `speak`, `reset` or a preference (`bigCursor`, `colorFilter`…) |
| `font` | `{ family, url? }` | reading fonts when installed, then Verdana | the easy-to-read font; nothing is downloaded unless you give `url` |
| `speak` | `(text) => unknown` / `false` | the browser's speech synthesis | read aloud through your own voice service |
| `stopSpeaking` | `() => void` | — | stops your own `speak` |
| `readTarget` | element / accessor | `<main>`, else `<body>` | what "Read the page" reads; a selection is read first |
| `onChange` | `(prefs) => void` | — | after every change, with all preferences |
| `motion` | `true` `"scale"` `"fade"` `"rise"` `false` | `true` | the entrance, the rows rising, the preview pulse |
| `trigger` | node / `false` | an IconButton with the accessibility mark | your own button, or none (open it with `open`) |
| `open` / `onOpenChange` | boolean / `(open) => void` | — | the popover's or drawer's open state |
| `placement` | placement | `bottom-end` | where the popover opens |
| `side` | `start` `end` | `end` | the drawer's edge |
| `labels` | `{ title, button, reset, text, color, reading, motion, speech, fontScale, lineHeight, letterSpacing, dyslexiaFont, contrast, colorFilter, readingRuler, bigCursor, underlineLinks, strongFocus, stopMotion, readPage, preview…, filters }` | translated | every text |
| `children` | node | — | your own controls after the groups |
| `class` | class | — | |

Exports: `AccessibilityPanel`, `AccessibilitySettings`, `openAccessibilityPanel`, `accessibilityIcon`. The manager's new
preferences: `lineHeight`, `letterSpacing`, `dyslexiaFont`, `colorFilter`, `readingRuler`, `bigCursor` (with
`configureA11y({ readableFont, filterMode: "correct" | "simulate" })`).

## Accessibility

The button is named "Accessibility settings" and says whether the panel is open (`aria-expanded`); the popover and the
drawer are non-modal dialogs named by their title, Esc closes them and the focus returns to the button. Each group is a
`group` named by its heading; toggles are switches with their labels, the sliders speak their values ("125%"), the
colour filters are a radio group of preview cards. The colour filters act on the page root, so the panel itself is
filtered too (what you see is what you get). "Read the page" uses the browser's own voice unless the app gives one.

## Motion

On the motion engine (`play`): the panel scales in, rows rise one after another, the accessibility mark turns once on
"Reset all", the preview card pulses on each change. The reading ruler glides on the engine's clock (it is a reading
aid, so it keeps following while animations are paused) and jumps with reduced motion. `motion={false}` or reduced
motion keep the panel still; "Stop animations" sets the whole app's motion to reduce.

## Composed of

IconButton, Button, Toggle, Slider, ChoicePicker, Popover, Drawer, SectionLabel
