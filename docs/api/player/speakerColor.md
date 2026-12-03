`speakerColor(name, color?)` returns the theme colour token for a speaker: the colour you give, or else the one picked by their name (`cat-1` to `cat-8`, from `speakerSlot()`). `SpeakerLabel` uses it, and you can use it to give an `Avatar` the same colour.

## When to use

- An `Avatar`, a badge or a chart series for a speaker that should match their `SpeakerLabel`.
- A per-speaker override table: pass the override as `color` and the rest fall back to the name.
- For a raw CSS variable use `speakerSlot()`.

## Parameters

- `name`: the speaker's name.
- `color`: a theme colour token (`"brand-pink"`...). `null` or `undefined` falls back to the name's slot.

## Returns

A `ColorToken`: your `color`, else `"cat-N"` where `N = speakerSlot(name)`. Use it anywhere March takes a colour token, such as the `color` prop of components.

## Example

```tsx
import { Avatar } from "march/ui";
import { SpeakerLabel, speakerColor } from "march/player";

export const Person = (p: { name: string }) => (
  <>
    <Avatar name={p.name} color={speakerColor(p.name)} />
    <SpeakerLabel name={p.name} />
  </>
);

speakerColor("Ece"); // "cat-N" by name
speakerColor("Ece", "brand-pink"); // "brand-pink"
```

## Common mistakes

- Passing a raw CSS colour (`"#ff0000"`): it expects a theme colour token.
- Calling it with different strings for one person across views: the colours would not match.
