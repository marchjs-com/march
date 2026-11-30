`Reveal` makes content arrive instead of just appearing. You wrap a block in it; until the block scrolls into view its
children are invisible, then they animate in (fade, rise, fall, slide, scale, blur or a 3D flip), one after another.
It is the building block behind the entrances of almost every landing component (Pricing, ProjectGrid, StatsBand,
SectionHead …); use it directly for your own sections.

## When to use

- A group of cards, list items or paragraphs that should enter as the visitor scrolls down: **Reveal**.
- The same effect on an element you already have, without a wrapper: the action **`revealOnScroll`**
  (`<ul use:revealOnScroll={…}>`).
- An effect that follows the scroll position instead of playing once: `scrub`.
- Parallax or a pinned story: **Parallax**, **ScrollStory**; Reveal only fades things in.
- Animation of something that changes later (a list item added): **`<For animate>`**; Reveal runs once, on first view.

## How it works

`Reveal` renders a wrapper (`<div class="m-reveal-box">`, or the `as` tag) with your content and starts
`revealOnScroll` on it once. The wrapper gets the class `m-reveal`; while it is `is-pending` CSS hides the children
(opacity 0), so nothing flashes before the animation.

- **Trigger.** When the block is about 8 % inside the viewport (`rootMargin` −8 % at the bottom, threshold 0.08), each
  target is animated with the motion engine (opacity, transform, filter only; no layout), delayed by
  `delay + index * stagger`. Then `is-revealed` is set and the animation never repeats.
- **Targets.** By default the direct children. `self` animates the wrapper itself (no stagger). `select` animates the
  descendants matching a selector (cards inside a grid); they are hidden by their own class until revealed.
- **Effects.** `up` (rises from below), `down`, `start` / `end` (slide from the inline start / end; mirrored in RTL),
  `fade`, `scale` (from 92 %), `blur`, `flip` (tilts in), or `none`. Pass `{ from, to }` for your own keyframes.
- **Scrub.** With `scrub`, nothing plays; the effect is tied to the scroll (0 to 1 while the block passes the first
  45 % of the viewport), children a little after each other. The scroll timeline loads only for scrubbed reveals.
- **Reduced motion.** Content is simply shown at once (no animation, nothing hidden).
- Cleanup is automatic: the observer is stopped when the owner is disposed.

## Props

- `effect` — a name above, `"none"`, or `{ from, to }`. Default `"up"`.
- `easing` — a motion-engine easing name or CSS easing; default `"expo"`.
- `stagger` — ms between children, default 70; `0` plays all at once.
- `delay` — ms before the first starts, default 0.
- `duration` — ms, default 720.
- `distance` — px for up / down / start / end, default 28.
- `scrub` — follow the scroll.
- `self` — animate the wrapper, not its children.
- `select` — CSS selector of the descendants to animate.
- `as` — wrapper tag, default `div`. `class` — extra class.
- `children` — the content. Any other attribute (`id`, `style`, `data-*`, `aria-*`) goes to the wrapper.

## Example

```tsx
import { Reveal } from "march/landing";
import { Card } from "march/ui";

function Features() {
  return <>
    {/* three cards rise one after another when the row scrolls into view */}
    <Reveal effect="up" stagger={90} class="feature-row">
      <Card>Fast</Card>
      <Card>Small</Card>
      <Card>Accessible</Card>
    </Reveal>

    {/* one block that blurs in from the inline start, after a short pause */}
    <Reveal self effect="blur" delay={120} as="section" aria-label="About">
      <p>We build tools people enjoy.</p>
    </Reveal>

    {/* your own keyframes */}
    <Reveal effect={{ from: { opacity: 0, transform: "rotate(-8deg)" }, to: { opacity: 1, transform: "rotate(0deg)" } }}>
      <h2>Hello</h2>
    </Reveal>
  </>;
}
```

## Accessibility and keyboard

Reveal only changes opacity and transform; it adds no roles and does not change focus order. Hidden children are
visually hidden, not removed, so a screen reader still reads them. With `prefers-reduced-motion: reduce` everything is
visible immediately. Do not hide essential information behind an effect that depends on scrolling.

## Common mistakes

- Wrapping a single big element and expecting a stagger: the stagger is between children; use `self` for one block, or
  put the pieces in separate children.
- Using `select` and also expecting the direct children to animate: with `select` only the matches animate.
- Using a Reveal for content above the fold that is already visible: it still plays once on load; use `effect="none"`
  or leave it out.
- Expecting it to replay on every scroll: it runs once; use `scrub` for scroll-linked motion.
