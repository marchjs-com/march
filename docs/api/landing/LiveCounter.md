`LiveCounter` is a number that grows while the visitor watches: "12,840 people on HADİ right now". It has a pulsing live
dot, the number with rolling digits, a label, and a small "+3" bubble that rises on every increase. Feed it real data
from your server, or give it a start value and a rate and let it simulate steady growth. It is a landing page element
that makes a product feel in use.

## When to use

- A live, ticking figure: online users, orders today, downloads: **LiveCounter**.
- A figure that counts up once when it scrolls into view, or follows a value without live styling: `Counter`.
- A row of static headline numbers: `StatsBand`.
- A stream of events rather than a total: `LiveFeed`.

## How it works

`LiveCounter` renders a root with the dot, the number (with the bubble layer) and the label.

- **Real data.** Give `value` (a number, signal or accessor). Every change is shown.
- **Simulated growth.** Without `value`, give `from` (start) and `rate` (average increase **per minute**). The counter adds
  a random step every `pause[0]`–`pause[1]` ms (default 1500 to 4500), sized so that on average it adds `rate` per minute
  (a step is at least 1). It runs only while the counter is on screen. If `value` is given, `rate` is ignored.
  `random` replaces the random source (for tests).
- **How digits change (`effect`).** `"roll"` (default) is the odometer: each digit that changes turns, built on `Counter`.
  `"none"` just updates the text. Or give a text animation function from `march/motion/text` (`scramble`, `splitFlap`,
  `odometer`, `glitch`…); `effectOptions` are passed to it (for example `{ duration: 800 }`), and an animation that counts
  also gets `start` (the previous value).
- **The dot.** `dot`: `true` (default, a pulsing `StatusDot`), `false`, or your own node; `dotColor` is its colour token
  (default success).
- **The bubble.** On every increase a "+N" bubble rises and fades. `bubble`: `true` (default), `false`, or
  `(diff, text) => content` for your own; `bubbleColor` colours it (default success).
- **The beat.** The number pulses once on every increase (`beat={false}` stops that).
- `format` takes `Intl.NumberFormat` options; `prefix`, `suffix` add content around the number; `label` says what is
  counted. With reduced motion the number changes without bubbles, beat or animation.

## Props

- `value` or `from` + `rate` (+ `pause`, `random`) — where the number comes from.
- `label`, `prefix`, `suffix`, `format` — what is written.
- `effect`, `effectOptions` — how digits change.
- `dot`, `dotColor`, `bubble`, `bubbleColor`, `beat` — the live decorations.
- `class` — extra class on the root.

## Example

```tsx
import { LiveCounter } from "march/landing";
import { splitFlap } from "march/motion/text";

function Presence() {
  // data from your server: the signal changes, the counter follows
  let $online = 842;
  return <section class="presence">
    <LiveCounter value={$online} label="people online" />

    {/* no data yet: simulate about 30 new sign-ups a minute, with a split-flap board */}
    <LiveCounter
      from={12840}
      rate={30}
      effect={splitFlap}
      dotColor="brand-orange"
      label="sign-ups so far"
    />
  </section>;
}
```

## Accessibility and keyboard

Screen readers read the label and the final value; the rolling digits and bubbles are hidden from them, so they do not
announce every tick. The dot is decorative. There is nothing to focus.

## Common mistakes

- Using a simulated counter as a real statistic: `rate` makes up numbers. Use it for demos and mock-ups, and say so where it
  could mislead; feed `value` real data on a production claim.
- Giving `value` and `rate` together: `rate` is ignored.
- Passing a text animation that does not take `(el, options)`: `effect` expects a function from `march/motion/text`.
- Expecting `bubble` for decreases: bubbles and the beat show only on increases.
