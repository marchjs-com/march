`clipReveal(el, options)` shows an element by opening a window onto it: a circle growing from a point, a straight wipe,
a diamond, a stage curtain, venetian blinds or a rounded box. With `hide: true` it closes the window instead. The
element itself does not move; only the part of it that is visible changes (the CSS `clip-path` property), which makes it
a good fit for cards, images, panels and headings that should appear with some drama.

## When to use

- A one-off reveal or hide of an element: **clipReveal**.
- A fade or slide: `animate` with opacity or transform keyframes (cheaper for the browser).
- Showing or hiding while the element enters or leaves the DOM (`<If>`): a `transition:` is simpler; or call
  `clipReveal` yourself and wait for it.
- The same shapes between pages: the page variants `circle`, `curtain`, `blinds`, `wipe` (register them with
  `usePageTransitions`).
- Only the keyframes or a single value: **clipFrames**, **clipAt**.

## How it works

`clipReveal` builds the keyframes with `clipFrames` and plays them with `animate`, so it returns a `Playback` and obeys
global speed, "pause all" and reduced motion (under reduced motion the animation jumps to its end).

- Duration defaults to 700 ms and easing to `"in-out"`; any `animate` option you pass (`duration`, `delay`, `easing`,
  `fill`, `onComplete`...) overrides them.
- The text direction is read from the element (the nearest ancestor with `dir`, else `<html dir>`) unless you pass
  `rtl`, so `"wipe"` with `from: "start"` begins on the right in right-to-left pages.
- The shape keys (`shape`, `origin`, `from`, `count`, `vertical`, `radius`, `rtl`, `hide`) are not timing options; the
  engine ignores them.
- The default `fill` is `"none"`. A reveal ends with the element fully visible anyway, but a **hide** ends with the
  clip removed, which shows the element again, so pass `fill: "forwards"` (or set `hidden`) when you hide.

## Parameters and returns

- `el`: the element to reveal or hide.
- `options`: the shape options described at `clipAt` (`shape`: `"circle"` default, `"wipe"`, `"diamond"`, `"curtain"`,
  `"blinds"`, `"inset"`), `hide` (boolean) and any animation option.
- Returns the `Playback`.

## Example

```tsx
import { clipReveal } from "march/motion";

function Gallery(props: { photos: { id: number; src: string }[] }) {
  let $open: number | null = null;

  const show = (id: number, event: MouseEvent) => {
    $open = id;
    const card = event.currentTarget as HTMLElement;
    // Grow a circle from the click position (in % of the card)
    const r = card.getBoundingClientRect();
    clipReveal(card, {
      shape: "circle",
      origin: { x: ((event.clientX - r.left) / r.width) * 100, y: ((event.clientY - r.top) / r.height) * 100 },
      duration: 600,
    });
  };

  return (
    <For each={props.photos} key="id">
      {(p) => <img src={p().src} on:click={(e) => show(p().id, e)} />}
    </For>
  );
}
```

## Common mistakes

- Hiding without `fill: "forwards"`: the element reappears when the animation ends.
- Revealing with a `delay` but no `fill: "backwards"`: the element is fully visible until the delay is over.
- Using `hide: true` and then removing the element inside the same tick: wait for `finished` first.
