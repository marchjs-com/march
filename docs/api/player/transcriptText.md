`transcriptText(paragraphs, name?)` writes transcript paragraphs as plain text, one block per paragraph, each beginning with its time and speaker: `[0:12] Mert: Welcome to the show.` It is what the copy button of `TranscriptView` puts on the clipboard.

## When to use

- Copy or download a transcript as text.
- Putting a transcript into an email, a note or a prompt.
- For subtitle formats (SRT, WebVTT, JSON), use the exporters of `march/captions` instead.

## Parameters

- `paragraphs`: the `TranscriptParagraph[]` from `buildParagraphs()`.
- `name`: a function that turns a speaker id into the name to print, default the id itself. Use it to turn `SPEAKER_00` into "Mert".

## Returns

A string. Each paragraph is `[stamp] Name: text`; the speaker part is left out when a paragraph has no speaker. Paragraphs are separated by a blank line. The stamp is made by `stamp()` (rounded down).

## Example

```tsx
import { buildParagraphs, transcriptText } from "march/player";

const { paras } = buildParagraphs([
  { start: 12, end: 15, text: "Welcome to the show.", speaker: "SPEAKER_00" },
  { start: 16, end: 19, text: "Thanks.", speaker: "SPEAKER_01" },
]);

const names: Record<string, string> = { SPEAKER_00: "Mert", SPEAKER_01: "Ece" };
transcriptText(paras, (id) => names[id] ?? id);
// "[0:12] Mert: Welcome to the show.\n\n[0:16] Ece: Thanks."
```

## Common mistakes

- Forgetting `name` for recogniser ids: you would copy `SPEAKER_00` instead of the person's name.
- Expecting time ranges: only the start of each paragraph is written.
