`stamp(sec)` writes a time the way people read it in a transcript: `"1:23"`, or `"1:02:03"` from one hour on. It always rounds down, so a stamp never shows a moment that has not yet come.

## When to use

- The clickable timestamp before a paragraph or a comment.
- Any "time into the media" label that should not show fractions.
- For editing fields with fractions use `fieldTime()`; for a player clock with a width and hours rule use `clockText()`.

## Parameters

- `sec`: seconds. Negative or not-a-number values count as 0; fractions are cut off, not rounded.

## Returns

A string: minutes without padding, seconds with two digits (`"0:09"`, `"12:34"`), and an hour part only when needed (`"1:02:03"`). `stamp(59.9)` is `"0:59"`, not `"1:00"`.

## Example

```tsx
import { stamp } from "march/player";

stamp(9); // "0:09"
stamp(83.9); // "1:23"
stamp(3723); // "1:02:03"
stamp(-5); // "0:00"

export const Mark = (p: { t: number; onSeek: (s: number) => void }) => (
  <button onClick={() => p.onSeek(p.t)}>{stamp(p.t)}</button>
);
```

## Common mistakes

- Expecting `"00:09"`: the minute part is not padded.
- Using it as a duration display of a media length: a length is better rounded up or shown with `clockText()`.
