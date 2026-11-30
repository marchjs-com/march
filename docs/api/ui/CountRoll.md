`CountRoll` shows a number that rolls like an odometer when it changes: a like count going from 1,299 to 1,300, a
follower count, unread messages. Only the digits that actually changed move, upward when the value grows and downward
when it shrinks, so the eye catches the change without the whole number flickering. By default the number is written
in the short form of the active language (`12K`, `1.2M`; in Turkish `12 B`, `1,2 Mn`), and screen readers always get
the full number once.

## When to use

- A count that changes while the person watches (likes, comments, followers, votes): **CountRoll**.
- A like heart with its count: **LikeButton**, which already contains a CountRoll.
- A big animated statistic on a landing page: the landing **Counter** (its `mode="roll"` draws through CountRoll).
- A number that just sits in a table or a sentence: plain text with a pipe (`{n | number}`) or `formatCount(n)`.

## How it works

`CountRoll` runs once and returns `<span class="m-roll">` with two children: a visible box of digits (`aria-hidden`)
and a visually hidden copy for screen readers. An effect watches `value`, `format`, `hideZero` and the active locale:

- On the first draw, or when the element is not in the document, the digits are drawn without movement.
- When the value changes, the old and new texts are compared digit by digit and only the differing ones roll, over
  `duration` ms with `stagger` ms between neighbours, on the motion engine (global speed and "pause all" apply).
- With `roll={false}`, or when the user prefers reduced motion, the new digits replace the old ones at once.
- When only the format or the language changes (same value), the number is redrawn in the new form without rolling.
- Digits use tabular figures, so a rolling number never pushes the text next to it.

## Props

- `value` (required) — the number, plain or accessor / signal. `null` / `undefined` show nothing (not `0`) and leave the
  screen-reader text empty.
- `format` — `"compact"` (default): short from 1,000 on; `"full"`: every digit, grouped (`1,234`); or an object
  `{ format?: Intl.NumberFormatOptions; decimals?: number }` for your own Intl formatting, e.g.
  `{ format: { notation: "compact", maximumFractionDigits: 1 } }`. Below 1,000 compact and full look the same.
- `hideZero` — `true` shows nothing at 0 (an empty count next to an icon).
- `formatter` — `(n) => string` for your own visible text (`"1.2k likes"`); it wins over `format`.
- `spoken` — `(n) => string` for the screen-reader text; default is the full grouped number.
- `roll` — `false` swaps the digits at once instead of rolling. Accepts an accessor.
- `duration` — roll time in ms. Default `320`.
- `stagger` — delay between neighbouring digits in ms. Default `24`.
- `class` — extra classes on the root.

## Example

```tsx
import { CountRoll, Button } from "march/ui";

function VoteBox(props: { initial: number; vote: () => Promise<number> }) {
  let $votes = props.initial;
  const up = async () => {
    $votes = $votes + 1;            // optimistic: the digit rolls up at once
    $votes = await props.vote();    // the server's number (rolls again only if it differs)
  };
  return <div class="vote">
    <Button on:click={up}>Vote</Button>
    <CountRoll value={$votes} format="full" spoken={(n) => `${n} votes`} />
  </div>;
}
```

## Accessibility and keyboard

The moving digits are `aria-hidden`; a hidden text holds the full number (or your `spoken` text), so a screen reader
reads "1,234" instead of "1.2K" and never hears the digits roll. CountRoll is not focusable and has no keyboard
behaviour. It is not a live region: if the change itself must be announced, announce it yourself (a toast or a status
line). Inside a button without `aria-label`, the hidden text becomes part of the button's name.

## Common mistakes

- Passing `value={$count.peek()}` or a number read once: the count never changes. Pass the signal (`value={$count}`).
- Expecting `formatter` to change what screen readers hear: it only changes the visible text; use `spoken` for that.
- Using it for a value that changes many times a second (a timer, a progress percentage): every change starts a roll.
  Use plain text, or `roll={false}`.
- Writing a `hideZero` count inside a button that has no other name: at 0 the button then has no name at all.
