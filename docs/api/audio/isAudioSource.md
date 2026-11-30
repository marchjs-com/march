`isAudioSource(x)` tells you whether a value is already an `AudioSource` (something `audioSource()` made) or still a raw
input such as `"mic"`, an `<audio>` element, a `MediaStream`, a Web Audio node or a number function. It is also a
TypeScript type guard, so inside the `if` the value is typed as `AudioSource`.

## When to use

- You write a component or helper whose `source` prop accepts either form and you need to branch on it.
- You only want "give me a source whatever I was passed": call `toAudioSource` instead; it does this check and the
  conversion in one step, and ties a new source to the current owner.

## How it works

It returns true only for objects carrying March's private marker (a symbol registered with `Symbol.for("march.audioSource")`
that `audioSource` sets). It does not duck-type on `level` or `start`, so a look-alike object of your own is false, and
the check works across copies of the library on one page because the symbol is global.

## Parameters

- `x` — any value.

## Returns

`true` when `x` is an `AudioSource`; `false` for everything else, including `null` and `undefined`.

## Example

```ts
import { audioSource, isAudioSource, type AudioSourceLike } from "march/audio";

// accept a ready source or anything a source can be made from
function listen(input: AudioSourceLike) {
  const src = isAudioSource(input) ? input : audioSource(input);   // narrowed to AudioSource in the true branch
  return src;
}

isAudioSource(audioSource("demo"));   // true
isAudioSource("demo");                // false: still an input
isAudioSource({ level: () => 0 });    // false: only real sources count
```

## Common mistakes

- Making a new source with `audioSource(input)` without this check and so owning, and having to stop, a second source
  for the same microphone: pass sources through as they are.
- Forgetting to stop a source you created yourself in the false branch; `toAudioSource` does that for you.
