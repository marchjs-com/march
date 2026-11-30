`rollDigits` animates a number change like a mechanical odometer: only the characters that changed roll, the old one
sliding out and the new one sliding in. `1,204 → 1,205` moves just the last digit; `1,999 → 2,000` rolls every digit.
It is the engine behind March's animated counters (`CountRoll`, `Counter`) and is exported for your own number displays.

## When to use

- A live counter, price, score or timer you draw yourself: **rollDigits** into a container element.
- A ready component with the same effect: use `CountRoll` or `Counter`; they call this for you.
- A number that simply counts up from 0 to a target: `animateValue` or `tween` write the intermediate numbers.

## How it works

The text is drawn as one `<span>` cell per character (`.m-roll-d` for digits, `.m-roll-s` for separators and signs).
`rollDigits(box, from, to, options)` replaces the contents of `box` with the cells of `to`. If `from` and `to` have the
same length, the cells whose character is identical are left alone; every other cell is wrapped in a slot, a copy of the
old character (a ghost) slides out, and the new one slides in with a `back` easing. If the lengths differ, every new cell
rolls in (with no outgoing copy), because characters no longer sit under the same place values. Cells are aligned from the end, so the last digit
always rolls first: each cell's delay grows by `stagger` ms toward the left. Direction follows `up`: digits move upward
when the number grew, downward when it shrank. The animations run on the motion engine (global speed and pause apply).
The stylesheet `digits.css` is imported by the module; it gives cells tabular layout so neighbours do not jitter.

`drawDigits(box, text)` is the no-motion version for the first paint or reduced motion.

## Parameters

- `box` — the container element; its children are replaced.
- `from`, `to` — the old and new text (already formatted: `"1,204"`, `"$9.50"`).
- `options.up` — `true` (default) rolls up, `false` down.
- `options.duration` — ms per digit, default 320.
- `options.stagger` — extra delay per cell from the right, default 24 ms.

## Returns

Nothing (`void`).

## Example

```tsx
import { effect } from "march";
import { rollDigits, drawDigits, reducedMotion } from "march/motion";

function Views(props: { count: number }) {
  let box: HTMLElement;
  let last = props.count;
  const fmt = (n: number) => n.toLocaleString("en-US");
  // the first paint comes from the JSX below; every later change rolls
  effect(() => {
    const next = props.count;
    if (!box) return; // the element does not exist yet on the first run
    if (reducedMotion()) drawDigits(box, fmt(next));
    else rollDigits(box, fmt(last), fmt(next), { up: next >= last });
    last = next;
  });
  return <span bind:this={box} class="views" aria-label={fmt(props.count)}>{fmt(props.count)}</span>;
}
```

## Common mistakes

- Passing the unformatted number for `from` and a formatted one for `to`: the lengths differ and everything rolls in.
- Forgetting an accessible text: the cells are separate spans; put the full value in `aria-label` or visually hidden
  text.
- Calling it on a container that has other children you want to keep: they are replaced.
