`convert(value, to)` changes a JSON value into another JSON type and keeps as much of it as makes sense: the text `"42"`
becomes the number `42`, a list becomes an object, a number becomes its text. It never throws; when nothing sensible can
be kept it falls back to an empty value of the new type. `TreeEditor` calls it when you pick a different type from a row's
type badge, so that changing "number" to "text" does not erase what you typed.

## When to use

- You build a "change type" action for your own JSON editor or a schema-driven form.
- You coerce loose input (a text box) into the type a schema expects, with a forgiving rule set.
- Not for strict parsing: `Number("abc")` becomes `0` here, so errors are hidden. Use your own validation when wrong
  input must be reported.

## Parameters

- `v` — any JSON value.
- `to` — the target: `"string"`, `"number"`, `"boolean"`, `"null"`, `"object"` or `"array"`. (`"integer"` is not a target.)

## Returns

If the value already has that type it is returned as is. Otherwise:

- to `string`: objects and lists as JSON text (`JSON.stringify`), `null` as `""`, numbers and booleans with `String`.
- to `number`: text is read as a number (one comma is accepted as the decimal sign, `"3,5"` is `3.5`), `true` / `false`
  are `1` / `0`; anything else, or text that is not a number, gives `0`.
- to `boolean`: text is `true` for `true`, `1`, `yes`, `evet`, `on` (any case, trimmed), otherwise `false`; other values by
  truthiness, where `0`, `null` and empty objects or lists are `false`.
- to `null`: always `null`.
- to `array`: an object gives its values; `null` and `""` give `[]`; anything else is wrapped: `[value]`.
- to `object`: a list gives `{ "0": …, "1": … }`; `null` and `""` give `{}`; anything else becomes `{ value: … }`.

## Example

```ts
import { convert } from "march/ui";

convert("3,5", "number");        // 3.5
convert("abc", "number");        // 0
convert("Yes", "boolean");       // true
convert({ a: 1 }, "string");     // '{"a":1}'
convert(7, "array");             // [7]
convert(["x", "y"], "object");   // { "0": "x", "1": "y" }
convert(null, "string");         // ""
```

## Common mistakes

- Expecting a round trip: converting text to a list and back does not return the original text.
- Treating `0` from a failed number conversion as real input.
- Forgetting that every text outside the five true words is `false`: `"true "` works (it is trimmed), but `"y"`,
  `"ok"` and `"enabled"` give `false`.
