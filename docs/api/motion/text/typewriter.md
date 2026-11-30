`typewriter(el, options?)` types the element's text one character at a time with a blinking-style caret after the last
typed character, like a terminal or a hero line that writes itself. Pass `out: true` and it deletes the text instead.

## When to use

- A line that should be written out once (a greeting, a command in a demo): **typewriter**.
- Several phrases that type and delete forever ("We build apps / sites / tools"): `typeLoop`.
- Phrases that roll in and out without typing: `wordCycle`.
- Characters that flicker into place instead of being typed: `scramble`, `decode`, `matrix`.

## How it works

It is a "content effect": the text is split into characters (graphemes, so `İ`, `ğ` and emoji stay whole), and one
progress value from 0 to 1 runs on the motion engine's clock. At every frame the first `round(p * n)` characters are
visible and the rest are `visibility: hidden`. Hidden characters still take their space, so the line does not reflow
while typing.

- `duration` defaults to **55 ms per character** (so a 20 character line takes 1.1 s); `easing` defaults to
  `"linear"`. Give `duration` to set the total time instead.
- `caret` (default `true`) draws a thin bar (`span.m-tx-caret`, `currentColor`) right after the last visible character.
  `caret: false` types without it. The caret is removed when typing completes; it does not blink by itself.
- `out: true` runs it backwards: the text starts complete and is deleted. The parts then stay hidden until `stop()`.
- Screen readers get the real, complete text from a hidden copy from the first frame; the typed parts are `aria-hidden`.
- Entrances put the plain text back when finished (`keep` defaults to `false`).
- With reduced motion the complete text appears at once. `delay`, `iterations`, `essential` and the other
  `TextOptions` apply; `by` defaults to characters (`by: "word"` types word by word).

## Parameters and returns

`el` is the element whose text is typed. `options` is `TypeOptions`: all `TextOptions` plus `caret`. Returns a
`TextAnimation` (`playback`, `split`, `finished`, `replay()`, `stop()`).

## Example

```tsx
import { typewriter } from "march/motion/text";
import { onCleanup } from "march";

function Terminal() {
  let line!: HTMLElement;
  let anim: ReturnType<typeof typewriter> | undefined;

  queueMicrotask(() => { anim = typewriter(line, { delay: 300 }); });
  onCleanup(() => anim?.stop());

  // Erase the line, then type it again
  const redo = async () => {
    await typewriter(line, { out: true, duration: 600 }).finished;
    anim = typewriter(line);
  };

  return (
    <div>
      <code bind:this={line}>npm create march@latest</code>
      <button on:click={redo}>Redo</button>
    </div>
  );
}
```

## Common mistakes

- Typing text that contains markup you need clickable: the split keeps nested elements, but the caret sits between
  characters, so very long links look odd while typing.
- Expecting the caret to stay after the end: it is removed on completion.
- Starting two text animations on one element and expecting both: the second stops the first.
