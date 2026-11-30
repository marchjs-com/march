`rawAt(formatted, displayPos)` converts a caret position in the display text into a position in the raw value: how many
raw characters lie before it. It is a low-level helper for people who write their own input behaviour on top of a
mask. In `"(555) 12"` the caret at index 4 sits after the three raw digits `555`, so `rawAt` returns 3.

## When to use

- Mapping a selection or caret from the field's text to the raw value in a custom editor: **rawAt**.
- The other direction (raw index to caret): `displayAt`.
- In app code that only binds a value you do not need either: `TextInput mask` and `maskInput` do it.

## Parameters

- `formatted` — the result of `mask.format(raw)` (the `pos` array is used: `pos[i]` is the display index of raw
  character `i`).
- `displayPos` — an index in `formatted.text`.

## Returns

A number from 0 to the length of the raw value: the count of raw characters whose display index is below `displayPos`.
Literals do not count.

## Example

```ts
import { compile, rawAt, displayAt } from "march/mask";

const m = compile("(999) 999");
const f = m.format("55512");          // text "(555) 12", pos [1, 2, 3, 6, 7]

rawAt(f, 4);      // 3: the caret after "(555" has three raw characters before it
rawAt(f, 0);      // 0
displayAt(f, 3);  // 4: the caret that follows the third raw character
```

## Common mistakes

- Passing the raw string instead of the `Formatted` object.
- Using a position from a different value: `pos` belongs to that specific `format()` result.
