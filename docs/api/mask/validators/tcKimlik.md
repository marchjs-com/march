`tcKimlik(value)` checks a Turkish identity number (TC kimlik no) by its shape and its two check digits, and returns `true`
or `false`. Every genuine number satisfies the rule, so a typo is very likely to fail it.

## When to use

- Checking an identity number in your own code (a form submit, a server route, a bulk import): **tcKimlik**.
- A field that limits typing to eleven digits and shows the message: the `tcKimlikNo()` mask from `march/mask/presets`.
- A company's tax number: **vkn**.

## Parameters and returns

`value` is turned into text and spaces, dots, dashes and slashes are removed. It must then be eleven digits and the first one
may not be 0. The tenth digit must equal the sum of the digits in odd positions (1st, 3rd, 5th, 7th, 9th) times 7, minus the
sum of those in even positions (2nd, 4th, 6th, 8th), modulo 10 (kept positive). The eleventh digit must equal the sum of the
first ten digits modulo 10. If one of these fails the answer is `false`.

A `true` says only that the number is well formed. It does not say that it was issued, that the person is alive, or that the
person typing it owns it; for that you need the official identity verification service (KPS). Treat the number as personal
data and avoid logging it.

## Example

```ts
import { tcKimlik } from "march/mask/validators";

tcKimlik("10000000146"); // true: a well-formed number
tcKimlik("10000000147"); // false: wrong last digit
tcKimlik("01234567890"); // false: starts with 0
tcKimlik("1234");        // false: too short
```

## Common mistakes

- Using `true` as proof of identity.
- Passing a foreign national's number with another format; it is a different id.
