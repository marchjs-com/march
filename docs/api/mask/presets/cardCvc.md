`cardCvc()` is the mask for the security code printed on a payment card (CVC, CVV). It accepts digits only: three or
four of them. Like every payment preset it only formats; nothing is sent or charged.

## When to use

- The code field next to a card number: **cardCvc**. The number itself is **cardNumber**, the expiry **cardExpiry**.
- Any other short numeric code (a PIN, a verification code): **otp**.

## How it works

Without options the pattern is `999[9]`: three digits are required, a fourth is allowed, and the field is complete at
three. With `{ length: 4 }` the pattern is exactly four digits (American Express cards print four). The mask sets the
numeric keyboard and the autofill hint `cc-csc`, and its hint text is `000` or `0000`. There is no extra check: the
code is valid when it is full.

The mask does not know the card type; it does not read your card number field. To demand four digits for Amex, read
the type from `cardNumber()` (`onMaskState`, `state.name === "amex"`) and pass the length yourself.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { cardNumber, cardCvc } from "march/mask/presets";

export function CardForm() {
  let $number = "", $cvc = "", $type = "";
  return (
    <>
      <Field label="Card number">
        <TextInput bind:value={$number} mask={cardNumber()} onMaskState={(s) => ($type = s.name ?? "")} />
      </Field>
      <Field label="CVC">
        {/* a new mask when the card type changes: Amex prints four digits */}
        <TextInput bind:value={$cvc} mask={cardCvc({ length: $type === "amex" ? 4 : 3 })} />
      </Field>
    </>
  );
}
```

## Common mistakes

- Expecting `length: 3` to be required exactly: only `4` is special; any other call (including `3`) allows three or four.
- Storing the code. It should be sent to the payment provider and never kept in your state longer than needed.
