`spotlight` lights a set of cards from one light source: the pointer. As the mouse moves across a section, every card
near it glows from the exact point under the pointer, including when the pointer is in the gap between two cards, so
the light looks like a single spotlight sweeping over the group, the effect you see on modern product pages. The helper
only tracks the pointer and writes values; the glow itself is CSS.

## When to use

- A grid of feature cards, pricing tiers or tiles that should react to the mouse together: **spotlight**.
- A glow inside one element that follows its own pointer: use the `hoverParallax` action with `glare`, or write a
  pointer handler.
- A page-wide effect that is not tied to cards: custom CSS.

## How it works

You call `spotlight(root, { selector })` with a container (the document or an element) and a CSS selector for the cards. It
listens to `pointermove` and `pointerleave` on `root` and to scroll (so the light follows when the page scrolls under a
still mouse), and does its work at most once per frame on the motion clock. Each pass:

- finds the cards with `querySelectorAll` (so cards added later are included);
- measures all of them first, then writes (no layout thrashing);
- for every card within `reach` px of the pointer (distance to the card's box, 0 inside it), writes the pointer's
  position inside the card to the custom properties `--m-spot-x` and `--m-spot-y` (px) and adds the class `is-lit`;
  other cards lose `is-lit`;
- adds the class `m-spotlight` to every card once: the ready-made look in `motion.css` (a radial glow reading the
  variables). Set `look: false` to style the cards yourself, reading `--m-spot-x` / `--m-spot-y`.

Touch pointers are ignored (there is no hover). The return value stops the helper, removes the listeners and clears
`is-lit`.

## Parameters

- `root` — `Document` or `Element` that receives the pointer events.
- `options.selector` — CSS selector of the cards (required).
- `options.reach` — px from the pointer within which a card is lit, default 340.
- `options.look` — a class added to each card (default `"m-spotlight"`), or `false` for none.
- `options.litClass` — class of lit cards, default `"is-lit"`.
- `options.xVar`, `options.yVar` — names of the custom properties, defaults `--m-spot-x`, `--m-spot-y`.

## Returns

`() => void`: stops the effect.

## Example

```tsx
import { spotlight } from "march/motion";

function Features(props: { items: { title: string; text: string }[] }) {
  // one light for all cards inside this section; removed with the section
  const light = (section: HTMLElement) => spotlight(section, { selector: ".feature", reach: 280 });
  return (
    <section class="features" use:light>
      {props.items.map((f) => <article class="feature"><h3>{f.title}</h3><p>{f.text}</p></article>)}
    </section>
  );
}
```

## Common mistakes

- Giving `root` a very small element: the pointer events only reach what is inside it; use a container around all
  the cards, or `document`.
- Writing your own glow CSS and leaving `look` at its default: both apply; set `look: false`.
- Expecting it on touch screens: touch is ignored on purpose.
