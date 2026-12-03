`SpeakerLabel` shows who is speaking, written the same way in captions, transcripts and lyric duets: a coloured name chip, an SDH label such as `[NAME]`, or a coloured name. The colour comes from the name, so a speaker keeps one colour in every view, unless you give a theme colour.

## When to use

- Names beside captions, transcript paragraphs, chat voice messages or duet lines.
- A legend of speakers.
- Not for people with profiles: use `Avatar` and `Chip`; `speakerColor()` gives them the same colour.

## How it works

`variant` is `chip` (a pill, the default), `label` (SDH style `[ECE]`, in capitals; with `lang="tr"` the Turkish i becomes İ) or `text` (a coloured name). The colour is a `cat-1` to `cat-8` theme colour chosen by `speakerSlot(name)`, or the theme colour you give in `color`. The chip's white text sits on category colours that keep contrast in light and dark themes. Sizes are in `em`, so it follows the text around it. It is plain text for screen readers, which read the name as written.

## Props

- `name` (required): The speaker's name.
- `variant`: "chip" (default: a colored pill), "label" (SDH "[NAME]"), or "text" (a colored name).
- `color`: A theme color instead of the one from the name.
- `lang`: Language for the capital letters of "label" (Turkish "i" → "İ").
- `class`: Extra classes.

## Example

```tsx
import { SpeakerLabel } from "march/player";

export const Names = () => (
  <>
    <SpeakerLabel name="Mert" />
    <SpeakerLabel name="Ece" variant="label" lang="tr" />
    <SpeakerLabel name="Ayşe" variant="text" color="brand-pink" />
  </>
);
```

## Common mistakes

- Giving different strings for one person in different views: their colours will differ; use one name.
- Expecting 8 distinct colours for 20 speakers: there are only eight slots; give `color` to the ones that matter.
