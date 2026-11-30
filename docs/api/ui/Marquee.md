`Marquee` is a ticker: a line of content that scrolls sideways in an endless loop while it is on screen, like a news
band ("New: dark theme · faster search") or a strip of partner logos on a landing page. It is not a separate engine:
`Marquee` is **OverflowText** with two defaults changed, `trigger="visible"` and `mode="loop"`. Every prop of
OverflowText works and can override those defaults.

## When to use

- Announcements, a news band, a stock-ticker style line that should keep moving while visible: **Marquee**.
- A short row of logos or quotes that must always move and fill the width: **Marquee** with `duplicate`.
- A label that should scroll only on hover or focus when it is cut: **OverflowText** (its default triggers).
- Important information people must not miss: do not hide it in moving text; use an **Alert** or a **Notice**.

## How it works

`Marquee(props)` calls `OverflowText({ trigger: "visible", mode: "loop", ...props })`, so everything in the OverflowText
page applies. In short:

- It moves only while it is on screen (IntersectionObserver) **and** the content is wider than its box. A short text
  that fits stays still, even in a Marquee.
- In loop mode a separator (`"•"` by default) and an `aria-hidden`, inert copy of the content are appended, and the
  track slides linearly by one copy's width, then repeats, so the seam is invisible. `pause` holds at the start of
  each cycle (default 1000 ms; `pause={0}` for a continuous band).
- With `duplicate`, the content is repeated inside the item until it is wider than the box (`true`: as many copies as
  needed, at most 24; a number: exactly that many). This makes a short strip loop as well.
- Animation runs on `transform` through the motion engine (global speed and "stop all" apply), is cancelled when it
  scrolls off screen, and never runs under reduced motion: then the content stays clipped with a fade and the full
  text is in the `title` tooltip.

## Props

The same as OverflowText. The ones that matter most for a ticker:

- `text` / `children` — the content: a string or accessor, or any nodes (logos, icons, links).
- `separator` — between the loop copies: text or node, default `"•"`; `false` for nothing (logos spaced by CSS).
- `speed` — pixels per second, default `40`.
- `pause` — hold at the start of each cycle, ms, default `1000`.
- `duplicate` — `true` or a count: repeat short content so it fills the width.
- `trigger` — default `"visible"` here; `"always"` runs even off screen, `"hover"` turns it back into a hover effect.
- `mode` — default `"loop"` here; `"bounce"` / `"once"` travel to the end and back instead.
- `disabled` — accessor or boolean; stops it (for a user setting "reduce animations").
- `fade`, `delay`, `easing`, `play`, `host`, `class` — as in OverflowText.

## Example

```tsx
import { Marquee, Badge } from "march/ui";
import { For } from "march";

function Announcements(props: { items: () => string[] }) {
  // one line built from live data, moving while the bar is on screen
  return <div class="announce-bar">
    <Badge>New</Badge>
    <Marquee text={() => props.items().join("  ·  ")} separator="✦" speed={60} />
  </div>;
}

function Partners(props: { logos: { id: string; src: string; name: string }[] }) {
  // a short row repeated to fill the width, moving without stops
  return <Marquee duplicate separator={false} pause={0} class="partners">
    <For each={props.logos} key="id">{(l) => <img src={l().src} alt={l().name} height="32" />}</For>
  </Marquee>;
}
```

Space the logos with CSS on the unit: `.partners .m-marquee-unit { gap: 2rem; padding-inline-end: 2rem; }`.

## Accessibility and keyboard

Only the first copy is exposed; loop and duplicate copies are `aria-hidden` and `inert`, so a screen reader reads the
content once and Tab never lands on a copied link. Moving content is hard to read for many people: keep the text short
and repeatable, never put the only way to reach an action inside it, and offer a setting bound to `disabled`.
`prefers-reduced-motion` already stops it.

## Common mistakes

- Expecting a short text to move: without `duplicate`, content that fits does not scroll. Add `duplicate`.
- Putting links or buttons the person must click inside a moving strip: they are hard to hit, and the copies are inert.
- Giving each logo its own margin to space the copies: the last copy then has no gap at the seam; style
  `.m-marquee-unit` (gap plus end padding) instead.
- Building a ticker with CSS `@keyframes` and `animation: marquee`: it ignores reduced motion, RTL and the global stop.
