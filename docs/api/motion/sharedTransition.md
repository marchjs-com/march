`sharedTransition` makes one element appear to travel from one view into the next. A project card with a cover picture
opens a detail page; instead of the card disappearing and a new page appearing, the picture itself seems to grow into
the big cover at the top of the page. You tell it which element to start from, give it the code that renders the next
view, and mark the element in the next view that should receive it.

## When to use

- A list or grid item that opens a detail view (card to page, thumbnail to lightbox) in the same page: **sharedTransition**.
- The same effect across router navigation: set `data-m-shared={id}` on both elements and use `pageTransitions()`; the
  router does it on every swap.
- A button turning into a dialog (the container, not the same picture): `morph`.

## How it works

You call `await sharedTransition(name, from, update)`:

1. `from` is the element on the current view that starts the movement (the card's picture).
2. `update` is a function that renders the next view (it may be async). It must put an element with
   `data-m-shared={name}` into the new view: that is the destination.
3. Where the **View Transitions API** exists, the browser takes snapshots, `from` and the destination get the same
   `view-transition-name` (set and cleared through CSSOM, no style strings), and the browser morphs between them.
4. Where it does not, March keeps a clone of `from` in the effects layer, positioned where it was, runs `update`, and then
   plays `morph(clone, destination, { mode: "scale", duration: 560, easing: "expo" })`, which grows the new element
   out of the old one's box. The clone is removed when it ends.
5. With no `from`, reduced motion or a paused engine, it only runs `update` and resolves: the views just swap.

The promise resolves when the transition has finished. If the destination is not found, the view just changes without a
morph.

## Parameters

- `name` — the shared name: it must match `data-m-shared` on the destination (letters, digits, `-`, `_` are safest).
- `from` — the starting element, or `null`.
- `update` — `() => void | Promise<void>`; render the next view here.
- `options.duration` — ms for the fallback morph, default 560.

## Returns

`Promise<void>`: resolves when it is done.

## Example

```tsx
import { sharedTransition } from "march/motion";

function Projects(props: { items: { id: string; title: string; cover: string }[] }) {
  let $open: { id: string; title: string; cover: string } | null = null;
  const open = async (p: { id: string; title: string; cover: string }, e: MouseEvent) => {
    const img = (e.currentTarget as HTMLElement).querySelector("img");
    // the cover picture flies into the detail view's cover
    await sharedTransition(`project-${p.id}`, img, () => { $open = p; });
  };
  return (
    <If when={$open}>
      {(p) => <article><img data-m-shared={`project-${p.id}`} src={p.cover} alt="" /><h1>{p.title}</h1></article>}
      <Else>
        <ul>{props.items.map((p) => <li on:click={(e: MouseEvent) => open(p, e)}><img src={p.cover} alt="" />{p.title}</li>)}</ul>
      </Else>
    </If>
  );
}
```

## Common mistakes

- Setting `data-m-shared` after `update` has finished (for example in an async effect): the destination is looked up
  right after `update` resolves.
- Two elements with the same name in the new view: the first one in the document wins.
- Using it with elements that change their content between views: the morph is a picture of the old element; use it
  for the same image or block.
