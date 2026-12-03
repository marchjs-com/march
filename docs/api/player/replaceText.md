`replaceText(track, find, replace, options?)` replaces every occurrence of a text in the cues and tells you how many it replaced. It is the "Replace all" of the editor's find and replace.

## When to use

- Fixing a name or a spelling across a whole track.
- Replacing only inside a selection of rows (`options.indexes`).
- To change one cue by hand use `setCue()`.

## Parameters

- `track`: a `CueTrack`.
- `find`: the text to find; special characters are searched literally. An empty `find` does nothing.
- `replace`: the new text, used literally (a `$1` is not expanded).
- `options.matchCase`: match capitals exactly (default false).
- `options.indexes`: only the cues at these positions (default: all).

## Returns

`{ track, count }`: the new track and the number of replacements. A changed cue loses its styled runs. Its word times are kept only if the replacement can be made in the words too and they still spell the text; otherwise they are dropped.

## Example

```tsx
import { replaceText } from "march/player";

const track = { cues: [{ start: 0, end: 2, text: "Istanbul calling" }, { start: 3, end: 5, text: "istanbul again" }] };

const r = replaceText(track, "istanbul", "İstanbul");
r.count; // 2 (case is ignored by default)
r.track.cues.map((c) => c.text); // ["İstanbul calling", "İstanbul again"]

replaceText(track, "Istanbul", "X", { matchCase: true, indexes: [0] }).count; // 1
```

## Common mistakes

- Replacing across words with karaoke timings and being surprised when `words` disappear: the new text no longer lines up with the timings.
- Using `$&` or `$1` in `replace`: they are inserted as typed.
