`morph(from, to, options?)` makes one element grow out of another. The classic case is a button that "becomes" a dialog,
a thumbnail that becomes a full picture, or a card that opens into a detail panel: the new element starts exactly on top
of the old one's box and expands to its own final box, so the eye follows one object instead of seeing one thing vanish
and another appear. This is often called a container transform or a shared-element transition.

You lay the target out in its final place first (visible, in the DOM, with its real size); `morph` measures both
elements, animates the target from the source's box to its own, and hides the source while the target is shown. It
returns the engine's `Playback`, so it can be awaited, paused, reversed and cancelled like any animation.

## When to use

- A control opens a panel, dialog, sheet or menu and you want the panel to come out of the control: **morph** (and
  **morphBack** to close it).
- A small picture becomes the large one (same content, different size): **morph** with `mode: "scale"`.
- A whole page grows from the link that was clicked: the router variant **morphPage**.
- Moving the same element between two spots in the layout: a FLIP with **animate**, or a shared element in
  `pageTransitions` (`data-m-shared`).
- Changing only a shape or an icon: **shapeMorph** / **morphIcon**.

## How it works

Both elements are measured with `getBoundingClientRect()` (centre, size, corner radius, background colour). Then two
modes exist:

- `"clip"` (default): the target is moved so its centre sits on the source's centre and clipped with `clip-path:
  inset(...)` to the source's size, with the source's corner radius. During the animation the clip opens to the full box,
  the target moves to its place and its corner radius changes to its own. If both have a visible but different
  background colour, the colour blends too. The content is **not** stretched, it is revealed; the target's direct
  children fade in from 30% of the duration (`fadeContent`).
- `"scale"`: a FLIP. The whole target is moved and scaled from the source's box (`transform: translate() scale()`),
  content included. Right for two renderings of the same picture, wrong for text, which would be squashed.

By default the source is hidden (`visibility: hidden`) the moment the morph starts, so you never see two things. It
stays hidden until you morph back (**morphBack** shows it again). Default timing is `duration: 520`, `easing: "expo"`,
`fill: "none"`: when the animation ends nothing stays applied to the target, which keeps its own shadow and radius.

There is one morph run per element: a newer `morph` / `morphBack` on either element first stops the old one (its effects
removed, a source it hid shown again), so quick repeated clicks never stack animations.

## Parameters

- `from` - the element to grow out of (the button, the thumbnail). It must be visible and laid out.
- `to` - the element that grows. Must already be at its final place and size, not `display: none`.
- `options` - everything `animate` accepts (`duration`, `easing`, `delay`, `autoplay: false` ...) plus:
  - `mode` - `"clip"` (default) or `"scale"`.
  - `hideSource` - hide `from` while `to` shows. Default `true`.
  - `fadeContent` - clip mode only: fade `to`'s children in after the box has grown. Default `true`.

## Returns

A `Playback`, already playing unless `autoplay: false`. `await` it or use `.finished`.

## Example

```tsx
import { morph, morphBack, nextFrame } from "march/motion";

function Compose() {
  let $open = false;
  let fab: HTMLButtonElement | undefined;
  let sheet: HTMLElement | undefined;

  const open = () => {
    $open = true;
    // after the sheet is in the DOM at its final size, grow it out of the button
    nextFrame(() => morph(fab!, sheet!));
  };
  const close = async () => {
    await morphBack(sheet!, fab!);   // shrink back into the button, which is shown again at the end
    $open = false;                   // only now remove the sheet
  };

  return <div>
    <button ref={(el) => { fab = el; }} on:click={open}>Compose</button>
    <If when={$open}>
      <section class="sheet" ref={(el) => { sheet = el; }}>
        <h2>New message</h2>
        <button on:click={close}>Close</button>
      </section>
    </If>
  </div>;
}
```

## Common mistakes

- Calling `morph` before `to` is in the DOM, or while it is `display: none`: its size measures as 0 and the animation
  starts from nothing. Show it first, then morph.
- Removing the dialog at the same time as calling `morphBack`: remove it after `finished`.
- Expecting the source to come back on its own: it stays hidden after `morph` until `morphBack` (or a newer morph on
  those elements). Pass `hideSource: false` to keep it visible.
- Animating the target yourself at the same time (`transform`, `clip-path`): the morph owns those two properties for its
  duration.
