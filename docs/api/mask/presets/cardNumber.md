`cardNumber()` formats a payment card number into the groups printed on the card and checks it with the Luhn
algorithm. It recognises the card brand from the first digits and changes the grouping to match. It only formats; no
payment is made and nothing leaves the page.

## When to use

- The number field of a card form: **cardNumber**, with **cardExpiry** and **cardCvc** next to it.
- Another Luhn-checked number of your own: use `pattern(…, { check })` with `luhn` from `march/mask/validators`.

## How it works

It is a dynamic mask: the first digits choose one of nine patterns, the first match wins. American Express (`34`, `37`)
is `4-6-5` (15 digits); Diners Club (`300`–`305`, `36`, `38`, `39`) is `4-6-4` plus up to three more digits; Visa
(`4`), Discover, UnionPay (`62`), JCB (`35`) and Maestro take 16 to 19 digits in fours; Mastercard (`51`–`55`,
`22`–`27`) and Troy (`9792`) take exactly 16. An unknown start falls back to 16–19 digits in fours.

The raw value is the digits without spaces. `check` runs for a complete value and on blur: a number that fails the
Luhn test gives "Invalid card number". The brand is the mask's name: `onMaskState={(s) => s.name}` gives `"visa"`,
`"amex"`, `"mastercard"`… (nothing for an unknown start), handy for showing a logo.

Luhn only catches typos. It does not prove that a card exists or has funds; the payment provider decides that.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { cardNumber } from "march/mask/presets";

export function CardNumber() {
  let $number = "";
  let $brand = "";
  return (
    <Field label={`Card number ${$brand}`}>
      <TextInput bind:value={$number} mask={cardNumber()} onMaskState={(s) => ($brand = s.name ?? "")} />
    </Field>
  );
}
```

## Common mistakes

- Sending the spaced text to a provider: bind the raw value (digits only) or strip spaces.
- Treating a passing Luhn check as proof the card is real.
