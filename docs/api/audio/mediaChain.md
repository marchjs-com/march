`mediaChain(el)` returns the Web Audio path of an `<audio>` or `<video>` element: `{ input, output }`. A browser lets an
element feed Web Audio only once, through a single `MediaElementAudioSourceNode`; `mediaChain` creates that node the
first time and remembers it for the element's whole life. By default `input → output → speakers`, which is exactly what
the element did before. The point of the chain is that you can insert effects between the two nodes and every March
meter then shows the processed sound.

## When to use

- You want an equalizer, compressor, reverb or any Web Audio effect on a media element, while LevelMeter / Spectrum
  still read the result.
- You only want meters on an element: do not call it; `audioSource(el)` calls it for you.

## How it works

On the first call for an element it takes the shared context (`audioContext()`), makes the element's source node
(`input`) and a gain node (`output`), connects `input → output` and `output →` the speakers, and stores the pair in a
`WeakMap` keyed by the element (it is released with the element). Later calls return the same pair. `audioSource(el)`
connects its analysers to `output` and never to the speakers a second time, so audio is not doubled. Because the
element's own output is now routed through Web Audio, the element's volume still works, but a cross-origin file without
CORS headers will be silent: Web Audio cannot read it.

## Parameters

- `el` — the media element.

## Returns

`{ input: MediaElementAudioSourceNode, output: GainNode }`, or `null` when there is no Web Audio.

## Example

```ts
import { mediaChain, audioContext, audioSource } from "march/audio";

const video = document.querySelector("video")!;
const chain = mediaChain(video);
const ctx = audioContext();
if (chain && ctx) {
  // a bass boost between input and output
  const boost = ctx.createBiquadFilter();
  boost.type = "lowshelf"; boost.frequency.value = 120; boost.gain.value = 8;
  chain.input.disconnect(chain.output);          // remove the straight path
  chain.input.connect(boost).connect(chain.output);
}
const meter = audioSource(video);                // the meter now shows the boosted sound
```

## Common mistakes

- Calling `ctx.createMediaElementSource(el)` yourself: a second node for the same element throws. Always go through
  `mediaChain`.
- Disconnecting `output` from the speakers: the element goes silent; effects belong between `input` and `output`.
- Using a cross-origin media file without `crossorigin` and CORS headers: you get silence.
- Forgetting the `null` case when Web Audio is missing.
