`lookupWord(dictionary, word, context)` asks your dictionary function about one word and remembers the answer. `CaptionOverlay`, `TranscriptView` and `LyricsView` use it to show a gloss (a small translation) when a learner taps or hovers a word.

## When to use

- Language-learning views: tap a word, see its meaning, part of speech, pronunciation and examples.
- Your own word buttons, with the same cache and error rules as the components.
- You do not need it to call your dictionary once: call that function directly.

## Parameters

- `dictionary`: a `Dictionary` function `(word, context) => Gloss | null | Promise<...>`. It is yours: an API call, a local table, anything.
- `word`: the word. Use `bareWord()` first so punctuation does not reach the dictionary.
- `context`: a `GlossContext`: `lang` (language of the word), `target` (language to explain in) and `cue` (the cue the word is in, or `null`).

## Returns

A `Promise<Gloss | null>`. `Gloss` is `{ gloss, pos?, ipa?, examples? }`. The answer is cached per dictionary function, language pair and lower-cased word (in the word's language), so the dictionary is called once per word. A result without a string `gloss` counts as unknown (`null`). A thrown error or a rejected promise also gives `null`, but is forgotten, so a later call tries again.

## Example

```tsx
import { type Dictionary } from "march/ui";
import { bareWord, lookupWord } from "march/player";

const dictionary: Dictionary = async (word, { lang, target }) => {
  const r = await fetch(`/api/gloss?w=${encodeURIComponent(word)}&from=${lang}&to=${target}`);
  return r.ok ? await r.json() : null; // { gloss: "book", pos: "noun" }
};

const gloss = await lookupWord(dictionary, bareWord("kitap,"), { lang: "tr", target: "en", cue: null });
gloss?.gloss; // "book"
```

## Common mistakes

- Creating a new dictionary function for each render: the cache is keyed by that function, so every new function starts empty.
- Treating `null` as permanent: a failure is retried on the next call.
