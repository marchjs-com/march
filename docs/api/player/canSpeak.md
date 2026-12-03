`canSpeak()` tells you whether the browser can read text aloud with the system voice (the speech synthesis of the Web Speech API). Use it to decide whether to show a "pronounce" button at all.

## When to use

- Hiding the speaker button on a dictionary gloss, a lyric word or a transcript when the device cannot speak.
- Choosing between `systemSpeak()` and your own audio source.
- Not a check that a voice for a given language exists: it only says the feature is present.

## Returns

`true` when both `speechSynthesis` and `SpeechSynthesisUtterance` exist, `false` otherwise (server rendering, some embedded views). It reads the globals each time, so it is safe to call before the page is ready.

## How it works

It is a plain function with no state. `CaptionOverlay`, `TranscriptView` and `LyricsView` call it to decide whether their word buttons offer pronunciation when you do not pass your own `speak` function.

## Example

```tsx
import { canSpeak, systemSpeak } from "march/player";

export const Pronounce = (p: { word: string; lang: string }) =>
  canSpeak() ? <button onClick={() => systemSpeak(p.word, p.lang)}>Say it</button> : null;
```

## Common mistakes

- Calling `systemSpeak()` without checking: it resolves silently when there is no voice, so the user hears nothing and no error appears.
- Expecting `true` to mean the voice supports your language: the system picks a voice from the `lang` you pass.
