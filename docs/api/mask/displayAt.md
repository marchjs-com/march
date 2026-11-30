`displayAt(formatted, n)` converts "after n raw characters" into a caret position in the display text. After typing the
third digit of `(555) 12`, where does the caret go? Right behind that digit, before any literal that follows. It is the
inverse of `rawAt` and is what `maskInput` uses to put the caret back after it rewrites the field's text.

## When to use

- Placing the caret yourself after changing a masked value in a custom editor: **displayAt**.
- The other direction (display index to raw index): `rawAt`.
- In ordinary forms `TextInput mask` and `maskInput` keep the caret right for you.

## Parameters

- `formatted` — the result of `mask.format(raw)`.
- `n` — how many raw characters should be before the caret.

## Returns

An index in `formatted.text`. For `n` of 0 or less it is the position of the first raw character (after a leading
frame such as `(`), or 0 when nothing is typed. For `n` beyond the raw length it is the end of the text.

## Example

```ts
import { compile, displayAt } from "march/mask";

const input = document.querySelector<HTMLInputElement>("#phone")!;
const mask = compile("(999) 999 99 99");
const f = mask.format("5551");           // text "(555) 1"

input.value = f.text;
const p = displayAt(f, 4);              // 7: the end, after the fourth raw digit
input.setSelectionRange(p, p);
```

## Common mistakes

- Using the raw length as a display index: `"(555) 1"` is 7 characters for 4 raw ones; use `displayAt`.
- Calling it with a `Formatted` from before the edit: format again first.
