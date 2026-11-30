`reveal` is an action that makes an element fade and slide up into place the first time it scrolls into view. Until
then the element is invisible (opacity 0), so a long page comes alive as the reader moves down it instead of being
fully drawn on load. It plays once per element.

## When to use

- A section, card or heading that should enter as the reader reaches it: `use:reveal`.
- The same thing for ordinary content with no options: the common prop `m:reveal` (`m:reveal`, `m:reveal={200}` for a
  delay in ms, or an options object) does this on any element or component without writing the action.
- Something that must run code or toggle a class when visible, not just animate: `inView`.
- A component with fade, up, scale, blur, flip and stagger variants: the `Reveal` component.

## How it works

On mount the action sets `opacity: 0` inline (unless reduced motion is on, where the element simply stays visible) and
hands the element to `inView` with `once: true`. `inView` uses an `IntersectionObserver` that fires when 15 % of the
element is visible, with its bottom edge pulled 10 % inside the viewport so it starts slightly before the very edge.
At that moment the inline opacity is removed and the element animates from `opacity: 0; translateY(24px)` to its
natural state: 600 ms, `easeOutExpo` by default. The animation goes through the motion engine, so global speed, pause
and reduced motion apply. Without `IntersectionObserver` support the element is shown at once. If the page is a
prerendered one being taken over (`<html data-m-hydrating>`), the action does nothing: the element is already on screen
and must not flash.

## Options

Pass an object: `use:reveal={{ delay, duration, frames }}`.

- `delay` — ms before the animation starts (default 0); use increasing values for a hand-made stagger.
- `duration` — ms (default 600).
- `frames` — your own keyframes instead of the default fade-and-rise, for example
  `[{ opacity: 0, transform: "scale(.9)" }, { opacity: 1, transform: "none" }]`.

## Returns

A cleanup function that disconnects the observer (`use:` calls it).

## Example

```tsx
import { reveal } from "march/motion";

function Features(props: { items: { title: string; text: string }[] }) {
  return (
    <section class="features">
      <h2 use:reveal>What you get</h2>
      <For each={props.items} key="title">
        {(item, i) => (
          // each card waits a little longer than the previous one
          <article use:reveal={{ delay: i() * 80 }}>
            <h3>{item().title}</h3>
            <p>{item().text}</p>
          </article>
        )}
      </For>
    </section>
  );
}
```

## Common mistakes

- Using it on content above the fold that matters for the first paint: the element is hidden until observed.
- Giving the element its own `opacity` or `transform` styling: the entrance animation takes both over while it runs.
- Expecting it to replay on scroll back up: it runs once.
