`cleanPrefs(p)` takes caption settings that may be partial, old or edited by hand and returns a complete, valid `CaptionPrefs`. Anything missing or wrong is replaced by the value from `CAPTION_DEFAULTS`; numbers are kept inside their range.

## When to use

- You read settings from storage, a URL, a server or a user's file and must trust them before drawing.
- You merge a partial object (`{ size: 1.4 }`) into a full one.
- Not needed for the value that `captionPrefs()` returns when you only write whole objects; it is for input you do not control.

## Parameters

- `p`: a `Partial<CaptionPrefs>`, `null` or `undefined`.

## Returns

A new `CaptionPrefs`; the input is not changed. The rules: `font` must be a short family name (letters, digits, spaces, commas, quotes, hyphens; at most 80 characters); `size` is limited to 0.5 to 2.5; `opacity` to 0 to 1; `color` and `background` must be a safe colour or the default is used; `edge` must be one of `none`, `outline`, `shadow`, `raised`, `depressed`; `position` is `"top"` only when it says so, else `"bottom"`.

## Example

```tsx
import { cleanPrefs } from "march/player";

const fromStorage = JSON.parse(localStorage.getItem("my-captions") ?? "null");
const prefs = cleanPrefs(fromStorage); // always complete and valid

cleanPrefs({ size: 9, edge: "glow" as any });
// size 2.5 (clamped), edge "none" (not a known edge), everything else from CAPTION_DEFAULTS
```

## Common mistakes

- Expecting it to keep an out-of-range number: `size: 9` becomes `2.5`, not the default.
- Passing a colour with a script-like value: unsafe colours are replaced by the default.
