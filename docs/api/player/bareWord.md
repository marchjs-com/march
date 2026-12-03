`bareWord(token)` strips the punctuation from both ends of a token and returns the word itself: `"dünya,"` becomes `"dünya"`. Letters and digits of every script stay; the letters in the middle are never touched.

## When to use

- A word in a caption or lyric becomes a button for a dictionary lookup: look up the bare word, not `"dünya,"`.
- Counting or comparing words without punctuation.
- Not for normalising case or accents: it only trims the ends.

## Parameters

- `token`: a piece of text, usually one word with the punctuation stuck to it.

## Returns

The text without leading and trailing characters that are neither a letter nor a digit (Unicode letters and numbers). Quotes, dashes, commas, full stops, brackets and emoji at the ends go; an apostrophe inside (`don't`) stays. A token with no letters or digits becomes an empty string.

## Example

```tsx
import { bareWord } from "march/player";

bareWord("dünya,"); // "dünya"
bareWord("“Merhaba!”"); // "Merhaba"
bareWord("don't"); // "don't"
bareWord("..."); // ""

const lookupAll = (line: string) => line.split(/\s+/).map(bareWord).filter(Boolean);
```

## Common mistakes

- Expecting it to remove punctuation inside the word: `"e-mail"` stays as is.
- Forgetting the empty result: a token such as `"..."` gives `""`; skip it before a lookup.
