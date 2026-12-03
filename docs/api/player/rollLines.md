`rollLines(lines, message, max?)` folds one live-caption message into the few lines that are on screen. Speech recognisers send partial text that keeps growing and then a final version; this function replaces the open line for a partial, closes it for a final, and keeps only the last `max` lines.

## When to use

- Live captions from a speech-to-text socket or stream; `CaptionOverlay` uses it with `connectLive()`.
- Any rolling subtitle where a line is rewritten before it is final.
- Not for recorded cues: those are `CueTrack`s.

## Parameters

- `lines`: the current `LiveLine[]` (start with `[]`).
- `message`: a `LiveCue` (`{ text, final?, id?, speaker?, lang? }`) or a plain string, which counts as a final line. Objects with `transcript` and `isFinal` / `is_final` are accepted too. An empty or invalid message returns `lines` unchanged.
- `max`: how many lines to keep, default 3 (at least 1).

## Returns

A new `LiveLine[]` (`{ key, id, text, final, speaker, lang }`). With an `id`, the line with that id is replaced, otherwise the last line is replaced while it is not final; else the message is a new line. `final` defaults to true when the message does not say. The `key` stays the same while a line is rewritten, so lists can animate it in place.

## Example

```tsx
import { type LiveLine } from "march/ui";
import { rollLines } from "march/player";

let lines: LiveLine[] = [];

lines = rollLines(lines, { text: "merhaba dü", final: false }); // one open line
lines = rollLines(lines, { text: "merhaba dünya", final: false }); // the same line, rewritten
lines = rollLines(lines, { text: "Merhaba dünya.", final: true }); // closes it
lines = rollLines(lines, "Yeni cümle."); // a plain string is a final new line
```

## Common mistakes

- Sending partials without `final: false`: a message is final unless it says otherwise, so each partial would become its own line.
- Mutating the returned array: always pass the last result back in.
