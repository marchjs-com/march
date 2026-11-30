`toAudioSource(source, options)` is the one-line way for a component to accept a flexible `source` prop. If the value is
already an `AudioSource` it is returned untouched; otherwise (`"demo"`, `"mic"`, an element, a stream, a number
function) a new source is made and tied to the current owner so it stops when the component is removed. Every March
audio component reads its `source` prop through it.

## When to use

- You write your own audio component (a visualizer, a recorder indicator) and want it to take the same `source` prop as
  the built-in ones.
- In an app you want one source shared by several things, or control over `start()` and `stop()`: use `audioSource`
  yourself and pass the result; `toAudioSource` will keep it as it is and never stop it.

## How it works

It calls `isAudioSource(source)`. If true it returns the same object, so a source passed down from a parent stays owned
by the parent. If false it calls `audioSource(source, options)` and registers `onCleanup(() => s.stop())` on the current
owner, so the microphone or demo graph is released when the component is destroyed. That cleanup requires an owner: call
it while the component runs, not later from an event handler. The new source starts by itself: a number input at once, any other input
(`"mic"`, `"demo"`, an element, a stream) on the page's first user gesture (at once when the page already had one),
which is also when a microphone gets its permission prompt. Call `use(el)` to measure. A source you made with
`audioSource` yourself is never started or stopped here.

## Parameters

- `source` — an `AudioSource`, or any input (`AudioSourceLike`).
- `options` — `AudioSourceOptions` (`fftSize`, `smoothing`, `audible`, `bandEdges`), used only when a source is made.

## Returns

An `AudioSource`: the one you passed, or a new one.

## Example

```tsx
import { toAudioSource, type AudioSourceLike } from "march/audio";

// a tiny meter that works with source="mic", an <audio> element, or a shared AudioSource
function Glow(props: { source: AudioSourceLike }) {
  const src = toAudioSource(props.source);   // stops with this component if it was made here
  const el = <div class="glow" /> as HTMLElement;
  src.use(el);                               // measure while this element is on screen
  src.onUpdate(() => { el.style.opacity = String(0.3 + src.level() * 0.7); });
  return el;
}
```

## Common mistakes

- Calling it outside a component or effect: the new source then has no owner and is never stopped.
- Reading `props.source` once and expecting a later change of the prop to switch the source: it is read at setup.
- Expecting the microphone to start at call time: it starts on the page's first gesture. For another moment, build the source with `audioSource` and call `start()` yourself.
