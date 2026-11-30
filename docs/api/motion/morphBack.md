`morphBack(from, to, options?)` is the reverse of `morph`: an element that is on screen (a dialog, a sheet, a detail
panel) shrinks into the box of another element (the button it came from) and that element is shown again. Call it
when you close what `morph` opened, so the panel flies back to where it came from instead of just disappearing.

## When to use

- Closing a panel that was opened with **morph**: **morphBack** with the same two elements, swapped.
- Closing a panel that was not opened with `morph`, into a control: also fine; it only needs two elements in the DOM.
- A plain fade or slide on close: **animate**.

## How it works

`from` is the element that is visible now; `to` is the element it shrinks into. `to` is hidden
(`visibility: hidden`) as the animation starts, so only one of the two shows, and it is shown again at the end. The
animation is the `"clip"` or `"scale"` frame pair of `morph`, played backwards: `from` shrinks to `to`'s box, its corner
radius and background colour blend towards `to`'s, and in clip mode its children fade out in the first 35% of the time.
Defaults are `duration: 420`, `easing: "in-out"`, `fill: "forwards"`.

The shrunk end state is held until your `finished` handlers have run, then every effect and inline style the morph put on
`from` is removed. That gives you a moment to hide or remove `from`, and a `from` you only hide opens clean next time.
If a newer morph on either element starts while this one runs, this one is cancelled (state `"idle"`) and its
`finished` resolves.

## Parameters

- `from` - the element that is shown and shrinks.
- `to` - the element whose box it shrinks into; it must be in the layout (not `display: none`) at its own position.
- `options` - the same as `morph`: `mode` (`"clip"` default or `"scale"`), `fadeContent`, plus everything `animate`
  accepts. `hideSource` is not used here.

## Returns

A `Playback`; playing unless `autoplay: false`. Await `finished` before removing or hiding `from`.

## Example

```tsx
import { morph, morphBack, nextFrame } from "march/motion";

function Gallery(props: { photos: { id: number; src: string }[] }) {
  let $openId: number | null = null;
  let thumb: HTMLElement | undefined;
  let big: HTMLElement | undefined;

  const show = (id: number, el: HTMLElement) => {
    thumb = el;
    $openId = id;
    // scale mode: the same picture moves and scales from the thumbnail to the large view
    nextFrame(() => morph(thumb!, big!, { mode: "scale" }));
  };
  const hide = async () => {
    await morphBack(big!, thumb!, { mode: "scale" });
    $openId = null;
  };

  return <div class="gallery">
    <For each={props.photos} key="id">{(p) =>
      <img src={p().src} on:click={(e) => show(p().id, e.currentTarget as HTMLElement)} />}
    </For>
    <If when={$openId !== null}>
      <img class="lightbox" ref={(el) => { big = el; }} src={props.photos.find((p) => p.id === $openId)?.src}
           on:click={hide} />
    </If>
  </div>;
}
```

## Common mistakes

- Removing `from` before the animation finishes: the panel vanishes mid-flight. Remove it after `await`.
- Passing the arguments in the opening order (`morphBack(button, dialog)`): the first argument is the element that
  shrinks.
- Switching `mode` between open and close: pass the same `mode` to both so the motion mirrors itself.
