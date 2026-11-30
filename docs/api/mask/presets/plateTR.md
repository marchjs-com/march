`plateTR()` is the mask for a Turkish vehicle number plate: the province code, one to three letters and two to four
digits, like `34 ABC 123`. It writes capitals, adds the spaces and refuses an impossible province.

## When to use

- A form that asks for a Turkish plate (parking, insurance, fleet): **plateTR**.
- Another country's plate: write your own pattern, `pattern("AAA-999", { name: "plate" })`.

## How it works

The pattern is `99 L[LL] 99[99]`: two digits, a space, one to three letters, a space and two to four digits. Letters
are `a-z` of the English alphabet (no `ç`, `ş`…), turned into capitals with Turkish rules, with the dotted `İ` changed
to `I`, so typing `i` gives `I`. The first two digits are checked as they are typed: they must be a province from 01 to
81 (a first digit of 9 or a number above 81 is refused).

`check` runs on a complete value and keeps the real combinations only: one letter needs four digits (`34 A 1234`), two
letters need three or four (`06 AB 123`), three letters need two or three (`34 ABC 12`). Anything else gives "Invalid
plate". The mask does not know whether a plate was issued.

The raw value is the text without spaces (`"34ABC123"`). The keyboard is the text keyboard.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { plateTR } from "march/mask/presets";

export function Vehicle() {
  let $plate = "";
  return (
    <Field label="Plate">
      <TextInput bind:value={$plate} mask={plateTR()} />
    </Field>
  );
}
```

## Common mistakes

- Expecting `34 ABC 1234` to pass: three letters allow at most three digits.
- Comparing the raw plate with a spaced one in your data; use the same form on both sides.
