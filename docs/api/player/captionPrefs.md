`captionPrefs(key?)` returns the viewer's saved caption settings as a signal of `CaptionPrefs` (font, size, text colour, box colour, box opacity, edge and position). There is one signal per storage key, so every `CaptionOverlay`, `CaptionSettings` panel and `VideoPlayer` that uses the same key shows the same look and changes together.

## When to use

- You build your own caption surface (a lyrics screen, a subtitle line over a canvas) and want to honour the viewer's choice.
- You build your own settings control that edits the same value as `CaptionSettings`.
- A preview that must not touch the saved look: pass `false`.

## Parameters

- `key`: the storage key, default `"m-captions"`. Components that share the key share the value. `false` gives a fresh signal that is not saved and not shared.

## Returns

A `Signal<CaptionPrefs>`: call it to read, `.set(next)` to write. Writing saves through the persisted-storage manager, so the choice survives the next visit.

## How it works

The first call for a key creates a persisted signal that starts from `CAPTION_DEFAULTS` and keeps it in a map; later calls return the same signal. A stored value may be old or edited by hand, so pass it through `cleanPrefs()` before you use it, and `captionVars()` to turn it into CSS variables.

## Example

```tsx
import { captionPrefs, captionVars, cleanPrefs } from "march/player";

const prefs = captionPrefs(); // shared with every CaptionOverlay / CaptionSettings on "m-captions"

// make the text larger, keeping the rest
const larger = () => prefs.set({ ...prefs(), size: Math.min(2.5, prefs().size + 0.25) });

// apply the look to my own caption line
export const Line = (p: { text: string }) => (
  <p style={() => captionVars(cleanPrefs(prefs()))}>{p.text}</p>
);
```

## Common mistakes

- Creating two keys and wondering why the overlay ignores the panel: both must use the same `storageKey`.
- Writing a partial object: `set({ size: 1.5 })` drops the other fields. Spread the current value first.
