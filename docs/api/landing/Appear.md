`Appear` marks a group of elements that should show up one at a time during a `Presentation`. Each direct child of the
list is a step: the slide starts with none of them visible, and every press of "next" (arrow key, Space, the next
button) reveals one more, in order, before the deck moves on to the next slide. Going back hides them again in reverse.

By itself `Appear` is only a styled wrapper (`<ul class="m-appear">` by default). The behaviour lives in the
`Presentation` around it, which finds every `.m-appear` inside a slide and treats its children as the steps.

## When to use

- Bullet points or sentences you want to introduce one by one while you talk: **Appear** inside a `Slide`.
- A whole slide appearing in one move: that is just a `Slide`; no wrapper needed.
- Content that should appear on scroll rather than on a key press (a normal web page): `Reveal`.

## How it works

- `as` chooses the wrapper tag: `ul` (default), `ol`, `div` or any other. Put matching children in it (`<li>` for lists).
- A step is a direct child element of the wrapper. Several `Appear` groups on one slide add up: their steps run one
  after another in document order.
- `effect` is how each step enters when it is revealed: `up` (default, rises about half a line while fading in), `fade`,
  `scale` (grows from 80 %) or `none` (appears with no movement). With reduced motion the step simply appears.
- Steps that are not yet revealed are hidden; revealed ones carry the `is-shown` class.
- Outside a `Presentation` nothing drives the steps, so they stay hidden. Only use `Appear` inside slides.
- When the deck is printed, every step is shown on its page. The speaker view's preview of the next slide shows them too.

## Props

- `children` — the steps; every child element is one step.
- `as` — wrapper tag (default `"ul"`).
- `effect` — `"up"` (default), `"fade"`, `"scale"` or `"none"`.
- `class` — extra CSS class on the wrapper (a string, array or object).

## Example

```tsx
import { Presentation, Slide, Appear } from "march/landing";

function Deck() {
  let $slide = 0;
  return <Presentation bind:index={$slide} label="Quarterly review">
    <Slide layout="content" notes="Pause after each point.">
      <h2>What we shipped</h2>
      {/* each <li> appears on its own step */}
      <Appear effect="fade">
        <li>Offline mode</li>
        <li>Faster search</li>
        <li>Dark theme</li>
      </Appear>
    </Slide>
    <Slide layout="title"><h2>Questions?</h2></Slide>
  </Presentation>;
}
```

## Accessibility and keyboard

Hidden steps are not read by screen readers until they appear. The presenter uses the same keys as for slides (Right,
Down, Space, Page Down to reveal; Left, Up, Page Up to hide); there is no separate key.

## Common mistakes

- Using `Appear` outside a `Presentation`: the items stay hidden.
- Wrapping the items in one more element (`<ul><div><li>…</li><li>…</li></div></ul>`): the single `div` becomes the only
  step. The steps are the direct children.
- Expecting the slide to change on the first press: while steps remain, "next" reveals a step; the slide changes only
  after the last one.
