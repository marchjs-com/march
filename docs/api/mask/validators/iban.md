`iban(value)` checks an International Bank Account Number: the right shape, the right length for its country, and the
mod-97 check digits that make most typing mistakes visible. It returns `true` or `false`.

## When to use

- Checking an IBAN in your own code (a payment form, an import): **iban**.
- A field that formats and checks while typing: the `iban()` mask from `march/mask/presets`, which calls this function.
- You only need the length for a country: **ibanLength**.

## Parameters and returns

`value` is turned into text, spaces are removed and letters are capitalised, so `"tr33 0006 1005 1978 6457 8413 26"` is fine.
It is `false` unless the text is two letters, two digits and 8 to 30 letters or digits. If the country is in the registry,
the length must equal it (`TR` = 26, `DE` = 22, `GB` = 22); a country that is not listed skips the length rule. Last, the
first four characters are moved to the end, letters become numbers (A = 10 … Z = 35) and the whole number must leave a
remainder of 1 modulo 97.

A `true` means the number is well formed. It does not prove the account exists, is open or belongs to the name next to it.
The bank's own name and branch are not checked either.

## Example

```ts
import { iban } from "march/mask/validators";

iban("TR33 0006 1005 1978 6457 8413 26"); // true
iban("GB82 WEST 1234 5698 7654 32");      // true
iban("TR33 0006 1005 1978 6457 8413 27"); // false: wrong check digits
iban("TR33 0006 1005");                   // false: wrong length for TR
```

## Common mistakes

- Passing the value with the country missing (the `TR` removed by the masked field's `country: "TR"` option): add it back.
- Using `true` as proof of a working account; send a small payment or use your payment provider to confirm.
