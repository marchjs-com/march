`speakerSlot(name)` gives a speaker a stable colour slot from 1 to 8, the number in the `--m-cat-1` to `--m-cat-8` category colours. The same name always gets the same slot, so a speaker keeps one colour in captions, transcripts and lyric duets.

## When to use

- Colouring your own speaker chips, avatars or transcript margins to match `SpeakerLabel`.
- Choosing a CSS variable by hand: `var(--m-cat-${speakerSlot(name)})`.
- To get the theme colour token directly, use `speakerColor()`.

## Parameters

- `name`: the speaker's name, as shown. The slot is computed from its characters (a 31-based hash of the code points), so spelling and case matter.

## Returns

An integer from 1 to 8. The same name gives the same number in every session and on every device; different names may share a slot (eight colours only).

## Example

```tsx
import { speakerSlot } from "march/player";

speakerSlot("Mert"); // always the same number from 1 to 8

export const Dot = (p: { name: string }) => (
  <i style={{ background: `var(--m-cat-${speakerSlot(p.name)})`, display: "inline-block", width: 10, height: 10, borderRadius: 5 }} />
);
```

## Common mistakes

- Expecting every speaker to get a different colour: there are eight slots, so with more speakers colours repeat.
- Passing an id that changes (`SPEAKER_00` today, a name tomorrow): the colour would change too; always hash the same string.
