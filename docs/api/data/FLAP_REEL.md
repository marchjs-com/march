`FLAP_REEL` is the default reel of a SplitFlap cell: the characters printed on its flaps, in the order they turn. It
starts with a space (the blank flap, used for padding), then the Turkish alphabet in capitals (A B C Ç D E F G Ğ H I
İ J K L M N O Ö P R S Ş T U Ü V Y Z), then Q W X, the digits 0–9, and the signs `. , : - / ' ! ? & + # @`.

```ts
export const FLAP_REEL = " ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZQWX0123456789.,:-/'!?&+#@";
```

## When to use

You read it when you build your own reel for SplitFlap's `chars` prop and want to start from the default: add a few
characters, or cut it down so cells reach their target faster. You do not need it to use SplitFlap; it is the
default.

## How SplitFlap uses it

- A cell turns forward through this string; the distance from the current character to the target decides how many
  flaps fall, so a short reel settles faster.
- The reel has no lower-case letters, so SplitFlap upper-cases the text in the page's language before showing it
  (`istanbul` → `İSTANBUL` on a Turkish page).
- The first character is the blank used to pad text shorter than `length`.
- A character that is not on the reel (`€`, an emoji) is shown at once on its cell, without flaps.

## Example

```tsx
import { SplitFlap, FLAP_REEL } from "march/data";

// a price board: the default reel plus currency signs
const PRICES = FLAP_REEL + "₺€$";
<SplitFlap value={$price} chars={PRICES} length={8} align="end" />;

// a digits-only reel turns much faster than the full alphabet
<SplitFlap value={$gate} chars=" 0123456789" length={3} />;
```

## Common mistakes

- Building a reel without the leading space: the first character becomes the padding flap, so short text would be
  padded with `A`.
- Adding lower-case letters to the reel by accident: SplitFlap then stops upper-casing the text, and capitals and
  lower case become different flaps.
- Changing the order to "sort" it: the order is the turning order. Keep often-used characters near each other.
