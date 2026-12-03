`spreadWords(cue, lang?, perPart?)` makes word times for a cue that has only a start and an end. The text is cut into syllables (Turkish) or words, and the time from `cue.start` is shared among the parts by their letter count. `LyricsView` uses it so a line without word times can still fill like karaoke.

## When to use

- Karaoke fill or word highlight over a plain LRC or SRT line.
- Giving the editor something to drag: `timeWords()` builds on it.
- Not to improve real word times from the file: use those.

## Parameters

- `cue`: a `Cue`; `text` and `start` / `end` are read. A cue with no text or no length gives `[]`.
- `lang`: `"tr"` (default) uses syllables; any other value uses words.
- `perPart`: the most seconds a part may take, default `0.45`. The spread time is at most `max(0.6, parts * perPart)` seconds, and never more than the cue's own length, so a long held line fills at a singing pace instead of crawling across the gap.

## Returns

A `CueWord[]` (`{ text, start, end }`), contiguous from `cue.start`, with the times not rounded. The texts joined equal the cue text (new lines count as spaces). The last word does not necessarily reach `cue.end`.

## Example

```tsx
import { spreadWords } from "march/player";

const cue = { start: 10, end: 20, text: "araba geldi" };

const parts = spreadWords(cue, "tr"); // "a", "ra", "ba ", "gel", "di" over about 2.25 s from 10 s
const all = spreadWords(cue, "tr", Infinity); // spread over the whole 10 s
const words = spreadWords({ start: 0, end: 2, text: "Hello world" }, "en"); // two words
```

## Common mistakes

- Expecting the words to fill the whole cue: they are capped by `perPart`. Pass `Infinity` to fill it (as `timeWords()` does).
- Forgetting `lang` for non-Turkish text.
