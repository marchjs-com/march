`drawDigits(box, text)` writes a number (or any short text) into an element as one small cell per character, without any
motion. It is the first paint of an odometer: the same cell structure that `rollDigits` later animates, so a counter that
starts with `drawDigits` and updates with `rollDigits` rolls only the characters that changed. It is what the animated
counters (landing `Counter`, social `CountRoll`) use under the hood.

## When to use

- The initial value of a rolling counter, or the value when reduced motion is on: **drawDigits**.
- A change from one value to the next with motion: **rollDigits** (same module).
- A smooth count between two numbers (the text changes every frame): `animateValue` and write the text yourself.
- A plain number in the page: just text.

## How it works

`box.replaceChildren(...)` replaces everything inside `box` with one `<span>` per character of `text` (iterated by code point). A digit
`0-9` gets the class `m-roll-d`, any other character (comma, dot, currency, space) gets `m-roll-s`. The stylesheet `digits.css` is
imported by the module, so the cells line up (digits use tabular figures) and the area is ready for the roll animation. No animation
runs, so there is nothing to pause and nothing that reduced motion could affect.

## Parameters

- `box` (`HTMLElement`): the container that will hold the cells; its previous content is removed.
- `text` (string): the text to draw, for example `"1,204"` or `"$9.90"`.

## Example

```tsx
import { drawDigits, rollDigits } from "march/motion";
import { effect } from "march";

function Visitors(props: { count: number }) {
  let box!: HTMLElement;
  let shown = "";

  // First paint without motion, later changes roll only the digits that differ
  const show = (n: number) => {
    const text = n.toLocaleString("en-US");
    if (!shown) drawDigits(box, text);
    else rollDigits(box, shown, text, { up: text >= shown });
    shown = text;
  };

  effect(() => show(props.count));

  return <span bind:this={box} aria-label={String(props.count)} role="img" />;
}
```

## Common mistakes

- Expecting assistive technology to read the cells as one number: give the container an `aria-label` (or an accessible text next
  to it), because the digits are separate elements.
- Calling `drawDigits` on every tick of an animation: it rebuilds the cells each time; use it for the first paint and for
  reduced motion only.
- Feeding a string whose length changes between updates (a locale format that adds a separator): a change of length rolls every cell.
