`spotlight` is an action (a function you attach with `use:`) that puts a soft circle of light under the mouse pointer on
an element, like a torch moving over a card. It is a small hover flourish for cards, tiles and pricing tables.

## When to use

- Cards or tiles that should react to the pointer with a glow: **spotlight**.
- A tilt or magnetic pull that moves the element itself: the motion helpers `hoverParallax` or `tilt`.
- A static decorative background: `Aurora` or `Noise`.

## How it works

`spotlight(el)` is called once when the element is created:

1. It adds the class `m-spotlight` to the element: `position: relative`, plus a `::before` overlay (`inset: 0`,
   `pointer-events: none`, `border-radius: inherit`) filled with a `radial-gradient(240px circle at var(--m-spot-x)
   var(--m-spot-y), …)` of the theme's primary colour at 22% opacity fading to transparent.
2. It listens for `pointermove` on the element and writes the pointer position, relative to the element's top-left
   corner, into the CSS variables `--m-spot-x` and `--m-spot-y` (in pixels). Only those two variables change; the
   browser repaints the gradient, and no layout is recomputed.
3. It returns a cleanup function that removes the listener; March calls it when the element's owner is disposed.

Before the pointer first moves, the variables are unset and the light sits at the centre (`50% 50%`) of the element.
It does not follow touch scrolling in any special way: any `pointermove` on the element updates the position, including
touch and pen, and the light stays where the pointer left until the next move.

Notes on styling: set your own radius, size or colour by overriding the CSS (for example
`.m-spotlight::before { background: radial-gradient(400px circle at var(--m-spot-x) var(--m-spot-y), #fff3, transparent 70%) }`).
The class is added but never removed by the cleanup.

## Parameters and returns

`el`: the element to light. Returns `() => void`, the cleanup. With the `use:` directive you do not call it yourself.

## Example

```tsx
import { spotlight } from "march/fx";
import "march/fx/fx.css";

function Features(props: { items: { title: string; text: string }[] }) {
  return (
    <ul class="grid">
      <For each={props.items}>
        {(f) => (
          // Each card gets its own light that follows the pointer
          <li class="card" use:spotlight>
            <h3>{f().title}</h3>
            <p>{f().text}</p>
          </li>
        )}
      </For>
    </ul>
  );
}
```

## Common mistakes

- Importing the function but not the stylesheet: without `march/fx/fx.css` (the module imports it for you in a bundled
  app) nothing is drawn, because the light is pure CSS.
- Using it on an element that must stay `absolute` or `sticky`: `.m-spotlight` sets `position: relative`, so make your
  own rule win.
- Expecting the glow on touch devices without a pointer move: it appears only after a `pointermove`.
