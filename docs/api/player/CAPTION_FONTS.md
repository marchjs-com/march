`CAPTION_FONTS` maps the five named caption fonts to the CSS font stacks they stand for: `sans` (the page's own `--m-font`, falling back to the system UI font), `serif`, `mono`, `rounded` and `casual`. It is a frozen record of strings.

## When to use

- You build a font menu for caption settings: `Object.keys(CAPTION_FONTS)` is the list of names `CaptionSettings` offers.
- You draw your own caption text and want the same fonts as `CaptionOverlay`: `CAPTION_FONTS[prefs.font] ?? prefs.font`.
- Not for fonts of the rest of the page: those come from the theme.

## How it works

A caption font value is either one of these names or any font family. `captionVars()` looks the value up here: a name becomes its stack, anything else is used as written. The stacks end in generic families, so a viewer without the first font still gets a similar one.

## Example

```tsx
import { CAPTION_FONTS } from "march/player";

// a menu of the named fonts
const names = Object.keys(CAPTION_FONTS); // ["sans", "serif", "mono", "rounded", "casual"]

// the CSS stack for a saved value: a name, or any family used as written
const stack = (font: string) => CAPTION_FONTS[font] ?? font;
stack("mono"); // "ui-monospace, ..."
stack("Atkinson Hyperlegible"); // "Atkinson Hyperlegible"
```

## Common mistakes

- Expecting an unknown name to throw: a value that is not a key is simply used as a font family.
- Editing the record to add a font: it is frozen. Put a family in `CaptionPrefs.font` instead, for example `"Atkinson Hyperlegible"`.
