`audioContext()` returns the single browser `AudioContext` that every March audio source, meter and effect chain shares.
The browser limits how many contexts a page may open and every one costs a hardware connection, so March creates one,
the first time anyone asks, and hands the same object to everybody. It returns `null` where Web Audio does not exist
(Node, tests, very old browsers).

## When to use

- You build your own Web Audio nodes (an oscillator, a filter, a convolver) and want a March source to listen to them:
  create the nodes on this context, then pass the last node to `audioSource(node)`. Nodes from different contexts
  cannot be connected.
- You build an effects chain for a media element with `mediaChain`: the nodes in between come from this context.
- You only want meters: you do not need it; `audioSource` calls it for you.

## How it works

The first call constructs `new AudioContext()` (falling back to the prefixed `webkitAudioContext`) and stores it at
module level; later calls return it. Constructing it does not play anything and does not need a user gesture, but
browsers keep a context in the `"suspended"` state until the page has had one; a source's `start()` calls `resume()`
for you, so start it from a click or key press. If you use the context without a source, call `ctx.resume()` yourself.
The context is never closed: it lives as long as the page.

## Returns

The shared `AudioContext`, or `null` when the environment has no Web Audio. Always check for `null` before using it in
code that may run on a server.

## Example

```ts
import { audioContext, audioSource } from "march/audio";

// a 440 Hz tone for a meter demo: nodes of your own, listened to by a March source
const ctx = audioContext();
if (ctx) {
  const osc = ctx.createOscillator();
  osc.frequency.value = 440;
  osc.start();
  const tone = audioSource(osc, { audible: false });
  await tone.start();        // resumes the context, then the readings begin
  console.log(tone.sampleRate());   // the context's sample rate, e.g. 48000
}
```

## Common mistakes

- Creating your own `new AudioContext()` next to it: the nodes of two contexts cannot be connected and the browser may
  refuse a second one.
- Forgetting the `null` case in server-rendered or test code.
- Expecting sound before a user gesture: the context stays suspended until `resume()` runs after one.
