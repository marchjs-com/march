`CAPTION_DEFAULTS` is the caption look a viewer starts with: white sans text on a box of black at 75% opacity, no edge, at the bottom of the picture. It is a frozen `CaptionPrefs` object: `{ font: "sans", size: 1, color: "#ffffff", background: "#000000", opacity: 0.75, edge: "none", position: "bottom" }`.

## When to use

- You want to show or compare against the standard look: "Reset" in your own settings panel writes `{ ...CAPTION_DEFAULTS }`.
- You build your own caption settings and need a starting value that is always valid.
- Not for the viewer's current look: read `captionPrefs()` for that. The defaults never change.

## How it works

`captionPrefs()` starts from a copy of this object when nothing is stored, and `cleanPrefs()` fills every missing or invalid field from it. The object is frozen (typed `Readonly<CaptionPrefs>`), so it can be shared safely; spread it into a new object before changing anything.

## Example

```tsx
import { CAPTION_DEFAULTS, captionPrefs } from "march/player";

const prefs = captionPrefs(); // the saved look, a signal
const reset = () => prefs.set({ ...CAPTION_DEFAULTS }); // a "Reset" button
const bigger = { ...CAPTION_DEFAULTS, size: 1.5, edge: "outline" as const };
```

## Common mistakes

- Assigning to it (`CAPTION_DEFAULTS.size = 1.5`): it is frozen. Spread it into a new object instead.
- Writing the object itself into a signal and then mutating it; always store a copy.
