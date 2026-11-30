`viewTransition(update)` runs a DOM change as a browser View Transition: the browser takes a picture of the old state,
lets your function change the page, takes a picture of the new state and then cross-fades or morphs between the two
pictures on the compositor. You write the change as plain code (reorder a list, swap a panel, toggle a layout) and get a
smooth transition without animating each element. Where View Transitions are not available, the change just happens.

## When to use

- A change that rearranges or swaps big parts of the page and would otherwise flash: switching a grid to a list, a tab
  panel swap, sorting a gallery, opening a detail view.
- Page navigation between routes: use `pageTransitions()`, which already uses View Transitions and adds direction and
  variants.
- A whole-page restyle (dark mode, colour theme): use `themeWave()` for the circular reveal.
- One element with a known start and end: a normal `animate()`.

## How it works

`viewTransition` is `async` and resolves when the transition has finished. Its steps:

1. If the browser has no `document.startViewTransition`, or the visitor prefers reduced motion, or "pause all" is on, it
   simply awaits `update()` and returns: your change happens, with no animation.
2. Otherwise it calls `document.startViewTransition(update)`. The browser snapshots the old page, runs your `update`
   (which may be asynchronous: the browser waits for it), snapshots the new page and animates between them (a cross-fade
   by default).
3. It waits until your update has finished and the transition has ended. Failures of the browser's own promises (a
   transition that was skipped or interrupted) never make the returned promise reject. Note that in this path an error
   thrown inside `update` is swallowed as well, while in the no-support path it is thrown to you.

The default fade can be tuned in CSS with `::view-transition-old(root)` and `::view-transition-new(root)`. To make a
single element glide between its old and new place, give it a `view-transition-name` (for example
`style="view-transition-name: card-7"`) on both sides; the browser then moves and resizes it while the rest of the
page cross-fades. Names must be unique at any moment.

## Parameters

- `update` - `() => void | Promise<void>`: the function that changes the DOM (or your signals, if the DOM updates
  synchronously). The new state must be in the DOM when it returns.

## Returns

A promise that resolves when the transition is done (or immediately after the update when there is no transition).

## Example

```tsx
import { viewTransition } from "march/motion";

function Gallery(props: { photos: { id: number; src: string }[] }) {
  let $grid = true;
  const toggle = () => viewTransition(() => { $grid = !$grid; });
  return <section>
    <button on:click={toggle}>{$grid ? "Show as list" : "Show as grid"}</button>
    <ul class:grid={$grid} class:list={!$grid}>
      <For each={props.photos} key="id">{(p) =>
        // The same name on the same photo before and after: the browser moves it between layouts.
        <li style={{ "view-transition-name": `photo-${p().id}` }}><img src={p().src} alt="" /></li>}
      </For>
    </ul>
  </section>;
}
```

## Common mistakes

- Giving two elements the same `view-transition-name` at once: the transition is skipped. Make names unique (include
  the id).
- Doing the change outside `update`, for example before calling `viewTransition`: the browser then sees no difference.
- Changing state in `update` whose DOM update happens later: the new picture is taken too early. Make `update` return a
  promise that resolves when the DOM is ready, or update the DOM synchronously.
- Expecting it to run during reduced motion; it deliberately does not.
