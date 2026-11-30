`secretParts(value, regions?)` splits a string into the parts that may be shown and the parts that must be hidden. It
is the pure function behind **Secret**: Secret calls it to decide what to mask, and you can call it when you draw a
masked value yourself, for example in a table cell, a canvas, an export or a server-rendered email, so the masking rule
is the same everywhere.

## Parameters

- `value` — the full string.
- `regions` — the hidden ranges, each `[start, end]` by character index. `end` is not included; a negative index counts
  from the end (`-4` is "four before the end"); a missing `end` means "to the end"; indexes outside the string are
  clamped. Default `[[4, -4]]`: everything except the first and last four characters.

## Returns

An array of `{ text: string; hidden: boolean }` in order. Joining every `text` gives back `value`. Ranges are sorted,
and overlapping or touching ranges merge into one hidden part. Empty ranges (`end <= start`) are dropped. An empty
`value` returns `[]`.

One special case: when the **default** regions would hide nothing, because the value has 8 characters or fewer, the
whole value comes back as one hidden part. Regions you pass yourself are never widened.

## Example

```ts
import { secretParts } from "march/ui";

secretParts("sk_live_abcdef123456");
// [{ text: "sk_l", hidden: false }, { text: "ive_abcdef12", hidden: true }, { text: "3456", hidden: false }]

secretParts("4111111111111111", [[4, 12]]);
// [{ text: "4111", hidden: false }, { text: "11111111", hidden: true }, { text: "1111", hidden: false }]

secretParts("12345678");
// [{ text: "12345678", hidden: true }]   (short value: the default hides all of it)

// your own masking for a CSV export, with the same rule as the Secret on screen
const masked = (v: string) => secretParts(v, [[0, -4]]).map((p) => (p.hidden ? "*".repeat(p.text.length) : p.text)).join("");
```

## Common mistakes

- Sending the hidden parts to the page anyway (rendering `p.text` with a CSS blur): the point is to drop them. Draw a
  mask in their place, as Secret does.
- Expecting `[[4, -4]]` written by hand to behave like the default on a short value: only the default array itself
  triggers "hide everything".
- Counting with byte or grapheme indexes: indexes are JavaScript string indexes (UTF-16 code units), so an emoji may
  count as two.
