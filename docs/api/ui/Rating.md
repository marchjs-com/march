`Rating` draws a row of stars (or any other mark) to give or show a score: a product review, the quality of an answer,
a hotel's average of 4.3. Editable, it is a small radio group: the person clicks a star, or uses the arrow keys, and
hovering previews the score before the click. Read-only, it can show fractions — 4.5 fills half of the fifth star —
which makes it right for averages and, because the fill follows the number continuously, for an animated count-up.

## When to use

- A score on a small fixed scale (1–5, 1–10) given with one click: **Rating**.
- Showing an average score next to a product or review: **Rating** with `readonly`.
- A value on a wide or continuous range (0–100, a price): **Slider** or **NumberInput**.
- A yes / no or like: **Toggle** or a `pressed` **Button**.

## How it works

The component runs once and returns a `span` with `role="radiogroup"` holding `max` buttons, each a `role="radio"`.
It keeps no value of its own: it shows what `value` says, and when the person picks a score it calls `setValue` (given
by `bind:value`) and `onChange`. So the stars change on click only when you write the score back — with `bind:value` or
in `onChange`.

- A star is filled when the value reaches at least `n - 0.25`; a star the value only partly covers is clipped to that
  fraction (`--m-rating-part`). With `4.3` four stars are full and 30 % of the fifth is drawn.
- While the pointer is over a star the stars up to it are shown in a lighter tone (`is-hovering`); leaving the group
  shows the value again.
- `aria-checked` and the Tab stop follow the value rounded to a whole star (at least the first star).
- `readonly` turns every star into a disabled button, stops hover, keys and clicks, and keeps the value visible.
- Each mark is two layers, an empty one and a filled one; `icon` / `iconOn` replace them, and `animate={false}` removes
  the hover growth and the fade between them.

## Props

- `value` — `number` or an accessor; may be fractional. `0` or unset shows no filled star.
- `setValue` / `bind:value` — writes the picked score back.
- `onChange` — `(score) => void`, called with the picked whole number.
- `max` — number of marks (default `5`).
- `readonly` — show only.
- `size` — `"sm"`, `"md"` (default), `"lg"`.
- `label` — accessible name of the group (default "Rating").
- `starLabel` — `(n, max) => string`, name of each mark (default "3 of 5", translated).
- `icon` — the empty mark: an icon from `march/icons` or `(n) => node`; `iconOn` — the filled mark (defaults to `icon`
  when only `icon` is given, else the filled star).
- `animate` — `false` for no hover growth or fade.
- `class` — on the group. Colour comes from `m:color` (the theme's primary by default).

## Events

`onChange(score)` when the person clicks a star or moves with the keyboard (the value follows focus, as in any radio
group).

## Example

```tsx
import { Rating } from "march/ui";
import { heart } from "march/icons";

function ReviewCard(props: { average: number; count: number; rate: (n: number) => void }) {
  let $mine = 0;
  return <div class="review">
    {/* an average: fractions fill part of a star */}
    <Rating value={props.average} readonly size="sm" label={`Average ${props.average} of 5`} />
    <span>{props.count} reviews</span>
    {/* the person's own score, saved on every change */}
    <Rating bind:value={$mine} onChange={(n) => props.rate(n)} label="Your rating" />
    {/* hearts in the danger colour, ten of them */}
    <Rating value={7} max={10} readonly icon={heart} m:color="danger" starLabel={(n, max) => `${n} out of ${max}`} />
  </div>;
}
```

## Accessibility and keyboard

The group is a `radiogroup` named by `label`; each mark is a `radio` named "3 of 5" with `aria-checked` on the current
score. Only one mark is in the Tab order. ← → (mirrored in right-to-left pages), ↑ ↓, Home and End move and pick at
once, without wrapping past the ends. Read-only marks are disabled buttons, so the score is still read out but cannot
be changed.

## Common mistakes

- Giving `value={4}` and expecting clicks to change it: Rating keeps no state; use `bind:value` or write it in
  `onChange`.
- Letting people pick half stars: picks are whole numbers; fractions are for display.
- Using the same `label` for an average and the person's own rating: say which is which ("Average", "Your rating").
- Passing an icon as `iconOn` only: the empty mark stays the star outline; give `icon` too.
