`maskInfo(value, spec)` answers every question about a value in one call: its display text, its raw value, whether it
is complete, the mask's error message and the parsed value. It is for places where there is no input to watch: validating
a stored phone number on the server, a CSV import, a custom summary card.

## When to use

- Validating or inspecting a value outside an input: **maskInfo**.
- Only the display text: `formatMask`. Only the raw value: `unmask`.
- Live state of an input: `state()` of `maskInput`, or `onMaskState` on `TextInput`.

## Parameters

- `value` — raw, masked or any text; `null` / `undefined` count as empty.
- `spec` — any `MaskSpec`.

## Returns

An object with:

- `text` — the display text; `raw` — the raw value; `complete` — every required slot is filled (a number: it parses).
- `pos` and `rest` — where each raw character sits in `text`, and the template that is still unfilled (used by input
  controllers).
- `error` — the mask's message from `check` (a Luhn failure, an impossible date, a number out of range), or `null`.
  It is also computed for incomplete values when the mask has a check; masks such as `date()` return `null` until the
  value is complete.
- `value` — what `maskValue="parsed"` would give: a `Number` for `number()`, an ISO string for `date()`, otherwise the raw
  text.

## Example

```ts
import { maskInfo, date, number } from "march/mask";

const d = maskInfo("31.02.2026", date({ format: "DD.MM.YYYY" }));
d.complete;   // false: 31 February is refused, the digits that fit are kept
d.value;      // null

const n = maskInfo("1.234,5", number({ decimals: 2, locale: "tr" }));
n.text;       // "1.234,5"
n.value;      // 1234.5
n.error;      // null

if (!maskInfo(row.phone, "(999) 999 99 99").complete) flag(row);
```

## Common mistakes

- Reading `error` as "invalid": it is `null` for an incomplete value too. Check `complete` as well.
- Assuming it fixes a value: it reports; it never throws and never mutates.
