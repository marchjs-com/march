`systemSpeak(text, lang, options?)` says a text with the system voice and returns a promise that resolves when the voice has finished. It cancels whatever was being said first, so tapping several words in a row never queues them up.

## When to use

- A pronounce button next to a dictionary gloss, a lyric word or a transcript word.
- Highlighting the word being spoken, through `onBoundary`.
- When you have your own audio for the word, play that instead and pass your own `speak` function to the components.

## Parameters

- `text`: the text to say. An empty or white-space text does nothing.
- `lang`: a language tag such as `"tr"` or `"en-US"`; the system chooses a voice for it. Empty uses the default voice.
- `options.onBoundary`: called with the character index of each word as it starts.
- `options.rate`: speaking rate, default `0.95`.

## Returns

A `Promise<void>` that resolves when speech ends, fails or is cancelled by a later call; it also resolves at once when the system has no voice or the text is empty. It never rejects.

## Example

```tsx
import { systemSpeak } from "march/player";

// say a word, and mark each spoken word of a sentence
await systemSpeak("kitap", "tr");

const sentence = "Bugün hava çok güzel";
await systemSpeak(sentence, "tr", {
  rate: 0.85,
  onBoundary: (i) => console.log("now at", sentence.slice(i).split(" ")[0]),
});
```

## Common mistakes

- Waiting on it as proof that something was heard: it resolves silently when there is no voice (use `canSpeak()`).
- Calling it for a long text and then another call: the second call cancels the first.
