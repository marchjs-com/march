`normalizePhone(raw, country?)` turns a phone number as a person typed or pasted it — `"0 (532) 111-22-33"`,
`"0044 20 7946 0000"`, `"+90 532 111 22 33"` — into one canonical string of `+` and digits (`"+905321112233"`). It
produces the same form `PhoneInput` stores, as a plain function, so you can apply the rule outside the component: when
importing a CSV of contacts, before comparing two numbers, or on a server that receives numbers from an old form.

## Parameters

- `raw` — anything; it is turned into a string (`null` / `undefined` become `""`).
- `country` — optional calling code **with** the plus sign (`"+90"`, `"+44"`). It is put in front of a national
  number (one that starts with neither `+` nor `00`) after its leading zeros (the trunk prefix) are removed.

## Returns

A string of digits with at most one leading `+`, or `""` when `raw` has no digits. The steps, in order:

1. Every character that is not a digit or `+` is removed; a `+` that is not the first character is dropped.
2. A number that starts with `+` is returned as it is.
3. A number that starts with `00` (the international prefix) becomes `+` and the rest.
4. Otherwise, with `country`, the leading zeros are removed and `country` is prepended; without `country` the digits
   are returned unchanged (no `+`).

It does not check the length or that the country code exists; PhoneInput's mask does that while typing.

## Example

```ts
import { normalizePhone } from "march/ui";

normalizePhone("0 (532) 111-22-33", "+90");   // "+905321112233"
normalizePhone("0044 20 7946 0000");           // "+442079460000"
normalizePhone("+44 (0)20 7946 0000");         // "+4402079460000" (the "(0)" stays: see below)
normalizePhone("532 111 22 33");               // "5321112233" (no country: no "+")

// de-duplicate imported contacts by their phone number
const seen = new Set<string>();
const unique = rows.filter((r) => {
  const key = normalizePhone(r.phone, "+90");
  return key && !seen.has(key) && seen.add(key);
});
```

## Common mistakes

- Passing an ISO country code (`"TR"`): it is prepended literally (`"TR532…"`). Pass the calling code `"+90"`;
  PhoneInput accepts `"TR"` because its mask looks the code up, this function does not.
- Passing the calling code without `+` (`"90"`): the result has no plus sign.
- Expecting `"+44 (0)20…"` to lose the `(0)`: only national numbers have their leading zeros removed.
- Using it as validation: `"+1"` comes back as `"+1"`; check the length (or use PhoneInput's mask state) yourself.
