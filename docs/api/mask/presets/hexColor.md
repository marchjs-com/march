`hexColor()` is a mask for a colour written in hexadecimal, the way CSS and design tools write it: a `#` and then the
digits `0-9` and `A-F`. It adds the `#` for you, turns letters into capitals and reports a colour of the wrong length.

## When to use

- A text field for a colour code: **hexColor**.
- Picking a colour visually: the `ColorPicker` component (it can sit next to this field).

## How it works

The pattern is `#HHH[HHH][HH]`: the `#` is shown at once, then hexadecimal digits only; anything else is refused. A
valid colour has 3 digits (`#F80`), 6 (`#FF8800`) or 8 (`#FF880080`, with an alpha part). The pattern lets the user
type 4, 5 or 7 digits too, but `check` then reports "Use a #RRGGBB color" and the field is not valid.

The raw value is the digits without `#` (`"FF8800"`). With `maskValue="parsed"` the value is `"#FF8800"`, or an empty
string when the length is not 3, 6 or 8. A pasted `#ff8800` or `ff8800` is read. Note that the 4-digit short form with
alpha (`#F80C`) is not accepted.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { hexColor } from "march/mask/presets";

export function Brand() {
  let $color = "#FF8800";
  return (
    <Field label="Brand colour">
      <TextInput bind:value={$color} mask={hexColor()} maskValue="parsed" />
      <div style={{ background: $color || "transparent", height: "2rem" }} />
    </Field>
  );
}
```

## Common mistakes

- Using the raw value as a CSS colour: it has no `#`. Use `maskValue="parsed"`.
- Expecting `#RGBA` to work: only 3, 6 and 8 digits are valid.
