`TEXT_ANIMATIONS` is the catalog of every text animation in `march/motion/text`: a plain, read-only array with one entry
per animation (56 of them) that says which family it belongs to, which shared options it reads and, for some, a sample
text that shows it best. Tools, documentation pages and the showcase are built from it; the animations themselves never
import it, so it costs nothing in an app that does not use it.

## When to use

- You are building a picker, a gallery or a playground for text animations (a dropdown that lists them all, a preview
  grid): loop over `TEXT_ANIMATIONS`.
- You need to know which options are worth showing for an animation: its `options` list tells you which of `by`,
  `duration`, `stagger`, `easing` it reads.
- To actually run an animation, import it by name from `march/motion/text`; the catalog does not play anything.

## How it works

Import it from its own subpath so that it is not part of the animation bundle:
`import { TEXT_ANIMATIONS } from "march/motion/text/meta"`. Each entry has this shape (`TextAnimMeta`):

- `name`: the export name, such as `"rise"` or `"typeLoop"`.
- `family`: `"enter"` (entrances; every one also plays as an exit with `out: true`), `"exit"` (explode: ends with the
  text hidden; `out: true` plays it as an entrance), `"loop"` (continuous effects),
  `"decorate"` (underline, highlight, strike, gradientSweep, strokeDraw), `"content"` (typewriter, scramble, counter,
  wordCycle…: they change what is shown) or `"interactive"` (magnetic, repel).
- `options`: the shared options that have an effect on it, from `"by"`, `"duration"`, `"stagger"`, `"easing"`. Entrances,
  exits and loops list all four; decorations list `duration`, `stagger`, `easing`; most content effects list only `duration`;
  `typeLoop`, `wordCycle`, `morph` and the interactive ones list none.
- `sample` (optional): text that shows the effect best. `"|"` separates the words of a cycle (`"hızlı|küçük|erişilebilir"`),
  and `splitFlap`, `counter` and `odometer` carry a time, a price and a year.

The order is the order of the families above. A test checks that every exported animation appears in the list.

## Example

```tsx
import { TEXT_ANIMATIONS } from "march/motion/text/meta";
import * as text from "march/motion/text";

function Gallery() {
  let $family = "enter";
  const names = () => TEXT_ANIMATIONS.filter((a) => a.family === $family);

  // Play an animation by name on the preview element
  const play = (name: string, el: HTMLElement) => {
    const run = (text as Record<string, unknown>)[name] as (el: HTMLElement) => unknown;
    run(el);
  };

  return (
    <ul>
      <For each={names()}>
        {(a) => <li on:click={(e) => play(a().name, e.currentTarget)}>{a().sample ?? "March"}</li>}
      </For>
    </ul>
  );
}
```

## Common mistakes

- Importing it from `march/motion/text` (the animation entry): use the `march/motion/text/meta` subpath.
- Mutating the array: it is shared, read-only data.
- Assuming `options` lists every option an animation accepts: it lists only the four that change the result, and
  `delay`, `from`, `out`, `iterations`, `keep` and `essential` work on most animations too.
