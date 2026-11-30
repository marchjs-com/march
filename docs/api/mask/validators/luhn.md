`luhn(value)` runs the Luhn (mod 10) check, the checksum behind payment card numbers and several other ids. It catches a
mistyped digit or two swapped neighbours, and returns `true` or `false`.

## When to use

- Checking a card number in your own code, or any id that is Luhn-protected (some phone IMEI numbers, many national account
  numbers): **luhn**.
- A card field that groups digits and shows the brand: the `cardNumber()` mask from `march/mask/presets`, which uses this.

## Parameters and returns

`value` is turned into text and spaces, dots, dashes and slashes are removed, so `"4242 4242 4242 4242"` and
`"4242-4242-4242-4242"` both work. Anything left that is not at least two digits gives `false`. From the right, every second
digit is doubled (a result above 9 loses 9), all digits are added, and the sum must be a multiple of 10.

Luhn is a typo detector, not a security check: a number that passes can still belong to no card, and anyone can compute a
passing number. The function does not look at the length or the brand, so `"00"` passes. For cards, use `cardNumber()`,
which also limits the length per brand.

## Example

```ts
import { luhn } from "march/mask/validators";

luhn("4242 4242 4242 4242"); // true: a well-known test card number
luhn("4242 4242 4242 4241"); // false: one digit changed
luhn("abcd");                // false: not digits

// a custom id with a Luhn check digit
const ok = luhn(orderCode.replace(/[A-Z]/g, ""));
```

## Common mistakes

- Treating `true` as "the card is valid and has money"; only the provider can say that.
- Validating a card number only on the client: check on the server, too.
