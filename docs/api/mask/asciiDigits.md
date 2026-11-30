`asciiDigits(s)` replaces digits typed on other keyboards with the plain digits `0`–`9`: Arabic-Indic (`٠١٢٣`),
Persian (`۰۱۲۳`) and full-width (`０１２３`). Everything else in the string stays as it is. A person on an Arabic or
Japanese keyboard types `٠٥٥٥` and the mask should see `0555`; this is the helper that makes that true.

## When to use

You rarely call it yourself. Every mask already runs its input through it: pattern masks, `number()` and `text()` call
it before testing characters, so `9` slots accept all three digit families. Use it directly when you validate or store
a value outside a mask, for example a search box that must treat `١٢٣` and `123` as the same query.

## Parameters

- `s` — any string. Only the characters in the three digit ranges are converted; letters, separators and spaces are
  returned unchanged.

## Returns

A new string of the same length with every non-ASCII digit replaced by its `0`–`9` counterpart.

## Example

```ts
import { asciiDigits, formatMask } from "march/mask";

asciiDigits("٠٥٥٥ ۱۲۳ １２");   // "0555 123 12"
asciiDigits("Order #A-42");       // unchanged, no digits to convert

// A mask applies it for you, so Arabic digits fill a "9" slot:
formatMask("٥٥٥١٢٣٤٥٦٧", "(999) 999 99 99");  // "(555) 123 45 67"
```

## Common mistakes

- Expecting it to translate letters or currency symbols: it only maps digits.
- Calling it on every keystroke before `maskInput()`: the mask already does this, so the extra call changes nothing.
- Using it to display numbers in the reader's own digits: it goes the other way (to ASCII). For display, use
  `Intl.NumberFormat` or a `number()` mask with the locale.
