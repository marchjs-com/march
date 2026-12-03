`syllables(text, lang?)` splits a text into syllables. For Turkish (the default) it follows the vowel rules of the language; for other languages it returns one part per word. `LyricsView` uses it to fill karaoke syllable by syllable when a file has line times only.

## When to use

- Spreading the time of a line over syllables for karaoke (`spreadWords()` does this for you).
- Hyphenation hints for Turkish text, or counting syllables.
- Not a general hyphenator for other languages: they split by word only.

## Parameters

- `text`: the text.
- `lang`: `"tr"` (default) for Turkish syllables; any other value splits by word.

## Returns

A `string[]`. Joined, the parts give the text back exactly: spaces and punctuation stay with the part before them. The Turkish rules: one vowel per syllable; between two vowels with no consonant the cut falls before the second vowel (`sa-at`); one consonant goes with the next vowel (`a-ra-ba`); of two or more consonants the last goes with the next vowel (`kar-deş`, `Türk-çe`).

## Example

```tsx
import { syllables } from "march/player";

syllables("araba"); // ["a", "ra", "ba"]
syllables("kardeş"); // ["kar", "deş"]
syllables("saat"); // ["sa", "at"]
syllables("Hello big world", "en"); // ["Hello ", "big ", "world"]
syllables("Türkçe şarkı").join(""); // "Türkçe şarkı": the parts give the text back
```

## Common mistakes

- Using it for English: you get words, not syllables.
- Expecting foreign words in Turkish text to split by their own language's rules: the Turkish rules apply to every word.
