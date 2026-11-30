`staggerIn` brings a set of elements in one after another with a ready-made entrance. You give it the elements and,
optionally, which entrance to use ("rise", "pop", "flip" …), how far apart in time they start and where the wave
begins. It is the one-line way to make a list of cards, a grid of tiles or a row of buttons appear with life when a page
or a section opens.

## When to use

- Items that already exist and should enter together as a sequence (a page's cards, a menu's links, search
  results): **staggerIn**.
- Items that come and go over time (an inbox, a todo list): `animateList`, which animates additions, removals and
  moves.
- A custom entrance with your own keyframes: `animate(targets, frames, { stagger: stagger(…) })`.
- One element entering when it scrolls into view: `reveal`.

## How it works

`staggerIn` picks the keyframes of the preset (in direction) and plays them on all targets with the engine's
`stagger` delay. All presets animate opacity from 0 plus a transform: `fade` (opacity only), `scale` (from .85),
`rise` (from 16 px below, default), `slide` (from 24 px at the inline start, mirrored in RTL: it checks the first
target's direction), `pop` (from .4) and `flip` (a 3D turn from -80 degrees). The easing is `expo`, except `pop`
(spring) and `flip` (back). `fill: "backwards"` is set, so the items stay hidden during their delay instead of flashing
in their end state. Because it uses the animation engine, global speed, pause and reduced motion apply (with reduced
motion the animation ends at once). It returns the `Playback`, so you can `await p.finished`, cancel or reverse it.

## Parameters

- `targets` — an array-like of elements (`grid.children`, a `NodeList`) or a CSS selector string.
- `options.preset` — `"fade"`, `"scale"`, `"rise"` (default), `"slide"`, `"pop"` or `"flip"`.
- `options.each` — ms between the starts of neighbouring items, default 40.
- `options.from` — `"start"` (default), `"end"`, `"center"`, `"edges"` or an index.
- `options.grid` — `[columns, rows]`: delay by distance in a grid instead of by list position.
- `options.duration` — ms per item, default 520.

## Returns

A `Playback` of the whole sequence.

## Example

```tsx
import { staggerIn } from "march/motion";

function Dashboard(props: { cards: { id: string; title: string }[] }) {
  // run once when the grid exists: cards pop in from the centre of a 3-column layout
  const enter = (grid: HTMLElement) => {
    staggerIn(grid.children, { preset: "pop", each: 50, from: "center", grid: [3, Math.ceil(props.cards.length / 3)] });
  };
  return (
    <section class="cards" use:enter>
      {props.cards.map((c) => <article class="card"><h3>{c.title}</h3></article>)}
    </section>
  );
}
```

## Common mistakes

- Calling it before the elements are in the DOM: it animates what it is given at that moment.
- Running it on every update of a reactive list: every change replays the entrance; use `animateList` for changing lists.
- Using `slide` for vertical lists in a design that needs the movement from above: pick `rise`, or write your own
  frames with `animate`.
