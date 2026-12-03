`buildParagraphs(cues, options?)` turns a track of cues into the paragraphs and word list that `TranscriptView` shows. A new paragraph begins when the speaker changes, after a long pause, or when a paragraph grows too long. Every word gets a time, so a word can be clicked to seek and the spoken word can be highlighted.

## When to use

- Building your own transcript, a reading view or a search over words with times.
- Preparing text for export: with `transcriptText()` you get plain text.
- For the ready-made view, use `TranscriptView`.

## Parameters

- `cues`: a `Cue[]` (for example `track.cues`). Chapter cues and empty cues are skipped.
- `options.gap`: a pause longer than this many seconds starts a new paragraph, default 2.
- `options.max`: a paragraph that would pass this many seconds starts a new one, default 60.
- `options.lang`: language written on paragraphs whose cue has none.

## Returns

`{ paras, words }`. Each `TranscriptParagraph` has `id`, `speaker`, `start`, `end`, `text`, `first` (index of its first word in `words`), its `words` and `lang`. Each `TranscriptWord` has `text`, `start`, `end`, `para` and `at` (the offset in the paragraph text). The speaker comes from `cue.speaker` or a voice run. A cue without word times gets its words spread over the cue by their length.

## Example

```tsx
import { buildParagraphs, transcriptText } from "march/player";

const cues = [
  { start: 0, end: 3, text: "Welcome to the show.", speaker: "Mert" },
  { start: 3.2, end: 6, text: "Thanks for having me.", speaker: "Ece" },
  { start: 6.1, end: 8, text: "Let's begin.", speaker: "Ece" },
];

const { paras, words } = buildParagraphs(cues, { gap: 2 });
paras.length; // 2: Mert, then Ece (her two cues are one paragraph)
words[0]; // { text: "Welcome", start: 0, end: ..., para: 0, at: 0 }
```

## Common mistakes

- Passing an unsorted list: cues must be in time order, as a `CueTrack` keeps them.
- Expecting punctuation to be separate words: words are the tokens of the text as written.
