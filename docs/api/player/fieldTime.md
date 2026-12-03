`fieldTime(sec, digits?)` writes seconds the way an editing field shows them: `"1:23.40"`, or `"1:02:03.40"` from one hour on. The caption editor uses it for the start and end fields of each cue.

## When to use

- A timecode text field in your own editor, with hundredths of a second.
- Showing a precise time next to a cue (for people who retime by ear).
- For a plain clock without fractions ("1:23") use `clockText()` or `stamp()`.

## Parameters

- `sec`: seconds; negative or not-a-number values count as 0.
- `digits`: digits after the point, default 2. `0` leaves them out (`"1:23"`).

## Returns

A string `m:ss.ff`; minutes are not padded, seconds are (`"0:05.00"`), and hours appear only when needed (`"1:02:03.40"`). The text is rounded by `toFixed`, so `59.999` with two digits gives `"1:00.00"`.

## Example

```tsx
import { fieldTime } from "march/player";

fieldTime(83.4); // "1:23.40"
fieldTime(5); // "0:05.00"
fieldTime(3723.4); // "1:02:03.40"
fieldTime(83.456, 3); // "1:23.456"
fieldTime(83.4, 0); // "1:23"
```

## Common mistakes

- Expecting zero-padded minutes (`"01:23"`): minutes are not padded.
- Parsing the result with `Number()`: it is a timecode. Use the time parsers of `march/captions` to read it back.
