`vkn(value)` checks a Turkish tax number (VKN, vergi kimlik numarası): ten digits whose last one is a check digit computed
from the first nine. It returns `true` or `false`.

## When to use

- Checking a company's tax number in your own code (an invoice form, a server route, an import): **vkn**.
- A field that limits typing to ten digits and shows the message: the `vknNo()` mask from `march/mask/presets`.
- A person's identity number (eleven digits): **tcKimlik**.

## Parameters and returns

`value` is turned into text; spaces, dots, dashes and slashes are removed. It must then be exactly ten digits. For each of the
first nine digits, at position `i` (0 to 8), the function adds `digit + 9 − i`, takes it modulo 10, multiplies it by
`2^(9 − i)`, takes that modulo 9 (a non-zero start that gives 0 counts as 9), and sums the nine results. The last digit
must equal `(10 − sum mod 10) mod 10`.

A `true` shows that the number is well formed and a typo would very likely be caught. It does not show that the company
exists or that the name beside it is the right one.

## Example

```ts
import { vkn } from "march/mask/validators";

vkn("1000000018");   // true: a well-formed number
vkn("1000000019");   // false: wrong check digit
vkn("100 000 0018"); // true: separators are ignored
vkn("123");          // false: not ten digits
```

## Common mistakes

- Passing a 11-digit identity number; use `tcKimlik`.
- Treating `true` as proof of a registered company.
