`cueSpeaker(cue)` tells you who speaks a cue and gives the text without the speaker label. Caption files mark speakers in three ways, and it understands all of them: the `speaker` field, a voice run inside the styled text (WebVTT `<v Name>`), or an SDH prefix written in the text itself (`ECE: Hello`).

## When to use

- You draw your own caption line and want the name in a `SpeakerLabel` and the words without the prefix.
- Grouping cues by speaker.
- Not for sound cues: see `isSoundCue()`.

## Parameters

- `cue`: a `Cue`.

## Returns

`{ name, text }`. `name` comes from `cue.speaker`, else the first voice run of `cue.spans`; with neither and with no styled runs, from a prefix such as `NAME: ` (a name written in capital letters, up to 24 characters of capitals, digits, spaces, dots, apostrophes or hyphens, followed by a colon and a space). `name` is `null` when nobody is named. `text` is `cue.text` with the prefix removed only in that last case.

## Example

```tsx
import { cueSpeaker } from "march/player";

cueSpeaker({ start: 0, end: 2, text: "Merhaba", speaker: "Ece" }); // { name: "Ece", text: "Merhaba" }
cueSpeaker({ start: 0, end: 2, text: "MERT: Nasılsın?" }); // { name: "MERT", text: "Nasılsın?" }
cueSpeaker({ start: 0, end: 2, text: "Just text" }); // { name: null, text: "Just text" }
```

## Common mistakes

- Expecting a mixed-case prefix (`Ece: Hi`) to be taken as a name: only an all-capitals label counts (`ECE: Hi`), so ordinary text such as "Note: ..." is left alone.
- Using `cue.text` after you took the name from a voice run: the text of a voiced cue is not changed.
