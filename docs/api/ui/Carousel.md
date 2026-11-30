`Carousel` shows a row of slides that scrolls sideways and snaps so a slide always lines up with the start edge:
product photos, feature cards, testimonials, a "what's new" strip. One to four slides fit on a wide screen; on a phone
one slide is shown with a peek of the next so people see there is more. Round previous / next buttons sit at the
sides and fade out at the ends, and a row of dots below shows where you are and jumps to a position. The scrolling
itself is the browser's native scroll snapping, so touch swipes, trackpads and momentum feel like the platform.

## When to use

- A handful of items of equal weight that do not all need to be seen at once: **Carousel**.
- Content people must compare or not miss (prices, steps of a form): show it all, in a grid or a list. Hidden slides
  are rarely looked at.
- Only the position indicator, for your own pager or a story viewer: **PageDots**.
- A grid of photos that opens a viewer: **MediaGrid** with `openMedia`.

## How it works

`Carousel` runs once and returns a `<section>` that holds a scrollable track (`.m-carousel-track`), the two buttons
(IconButton, `variant="raised"`, `shape="round"`) and a PageDots row. The children become the slides; a plain string
or number child is wrapped in a simple centred slide box (`.m-carousel-text`), and nested arrays are flattened.

- The current position is derived from the track's scroll offset and the first slide's width, so it is right whether
  the track moved by a swipe, a wheel, a key or a button. It updates on every `scroll` event.
- The number of positions is `slides − perView + 1`. The previous button is disabled (and fades out) at position 0,
  the next one at the last position; there is one dot per position.
- A MutationObserver watches the track: slides added or removed later (a `<For>` inside) update the count. It is
  disconnected when the carousel's owner is disposed.
- Buttons and dots scroll to the slide with `scrollTo`, smoothly unless `smooth={false}`. Positions are measured from
  the first slide, so right-to-left pages work; the arrows also flip there.
- `swipe={true}` adds mouse dragging: a drag of more than 40 px moves one slide, a shorter one settles on the nearest,
  and the click that ends a drag does not reach the slide. `swipe={false}` turns off scrolling by hand; then the
  component itself moves the track with ← / →.

## Props

- `children` — the slides: nodes, or text / numbers (each becomes a plain slide box).
- `perView` — `1` (default), `2`, `3` or `4` slides per view on wide screens. Below 640 px it is always about one.
- `label` — accessible name of the carousel. Default "Carousel" (translated). Accepts a signal.
- `labels` — `{ previous, next, slide }`: names of the buttons and of each dot; `slide(n)` gets a 1-based number.
  Defaults "Previous", "Next", "Slide n" (translated).
- `arrows` — `false` hides the previous / next buttons. Default `true`.
- `prevIcon` / `nextIcon` — glyph or node of each button. Default chevrons.
- `dots` — `true` (default), `false`, or `(index, active) => content` to draw your own content in each dot
  (`index` is 0-based, `active` is an accessor).
- `smooth` — `false` makes the buttons and dots jump instead of scrolling smoothly. Default `true`.
- `swipe` — `"touch"` (default: fingers swipe, as the page scrolls), `true` (the mouse drags too) or `false` (only
  the buttons, dots and arrow keys move it).
- `class` — extra classes on the `<section>`. Colour it with the common prop `m:color`.

## Example

```tsx
import { Carousel, Card, Picture } from "march/ui";
import { For } from "march";

function Gallery(props: { photos: { id: string; src: string; alt: string; title: string }[] }) {
  return <Carousel perView={3} label="Recent work" swipe={true}
    labels={{ previous: "Earlier", next: "Later", slide: (n) => `Photo ${n}` }}>
    <For each={props.photos} key="id">{(p) =>
      <Card>
        <Picture src={p().src} alt={p().alt} width={640} height={400} fit="cover" />
        <h3>{p().title}</h3>
      </Card>}
    </For>
  </Carousel>;
}

// numbered dots, no arrows, jumps instead of smooth scrolling
const Steps = () => <Carousel dots={(i) => i + 1} arrows={false} smooth={false}>{["Plan", "Build", "Ship"]}</Carousel>;
```

## Accessibility and keyboard

The root is a `<section>` with `aria-roledescription="carousel"` and an `aria-label`. The track is focusable
(`tabindex="0"`), so ← / → scroll it with the keyboard. The previous / next buttons are labelled buttons, disabled at
the ends; the dots are labelled buttons with `aria-current` on the active one, and PageDots handles the arrow keys
and Home / End between them. Nothing auto-advances, so there is no motion to pause.

## Common mistakes

- Giving every slide a different width: the position is computed from the first slide's width; keep slides equal.
- Changing the gap between slides in CSS: the position maths assumes the 1rem gap of the stylesheet.
- Expecting `perView={3}` on a phone: narrow screens always show one slide and a peek.
- Putting important links in slides that never come into view, or leaving `label` at the default on a page with
  several carousels: name each one.
