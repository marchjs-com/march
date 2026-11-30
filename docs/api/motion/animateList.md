`animateList(container, options)` makes a list move like it is alive. It watches a container, and when children are
added, removed or reordered it animates them: new items come in, removed items leave, and every item that changes
position glides from where it was to where it is now. It works on the DOM, so it does not care how the children are
created (`<For>`, a loop, another library).

Without it a list changes in one frame: rows pop in, vanish and jump to new positions, which makes it hard for a person
to follow what happened after a sort, a filter or a delete.

## When to use

- A todo list, a table of rows, a card grid, a feed whose items change: **animateList**.
- Only the entrance of items that already exist (a grid appearing one tile after another on page load): **staggerIn**
  from the same module.
- A single element appearing or disappearing: the `transition:` directive or **animate**.
- When you render with `<For each={$items} key="id" animate>`, the template already animates moves; use `animateList`
  for containers you fill yourself or when you want its presets and ghost exits.

## How it works

`animateList` uses a `MutationObserver` on the container's direct children (`childList`) and a `ResizeObserver`. It
remembers the box (offset position and size) of every child. On each change it compares the new layout to the
remembered one:

- **Enter**: children that are new play the `enter` preset (default `"scale"`), delayed by `stagger` ms each when
  several arrive together.
- **Exit**: a removed child is already gone from the DOM, so the function appends an inert, `aria-hidden` clone of it
  at its old position and plays the `exit` preset (default `"fade"`) on the clone; the clone is removed when it ends.
  Screen readers and the focus order never see it.
- **Move**: every child that stayed but changed position slides from its old position to the new one (the FLIP
  technique) with the `easing` (default `"expo"`). A child that is caught mid-flight starts from where it is on the
  screen, so quick consecutive changes do not jump.
- With reduced motion nothing animates; the list just changes.
- If the container's `position` is `static`, the function sets it to `relative` (the exit clones are absolutely
  positioned inside it).
- In an environment without `MutationObserver` (server rendering) it does nothing and returns a no-op.

## Parameters

- `container` (`HTMLElement`): the parent whose children are watched. Only direct children count.
- `options` (`ListOptions`, all optional):
  - `enter`: preset for new children, one of `"fade" | "scale" | "rise" | "slide" | "pop" | "flip"`, or `false` for
    none. Default `"scale"`.
  - `exit`: preset for removed children, same values, or `false`. Default `"fade"`.
  - `move` (boolean): animate position changes. Default `true`.
  - `duration` (ms): length of enter and move; exits take 70% of it. Default 420.
  - `easing`: easing of moves. Default `"expo"`; the enter presets bring their own (`"pop"` springs, `"flip"` uses
    `"back"`, the others `"out"`).
  - `stagger` (ms): delay between items that enter together. Default 30.

The `"slide"` preset follows the text direction (it comes from the right in right-to-left layouts).

## Returns

A function that stops watching, disconnects the observers and cancels animations in progress. Call it when the list is
removed, or use `animateList` as an action so March does it for you.

## Example

```tsx
import { animateList } from "march/motion";

function Todos() {
  let $todos = [{ id: 1, text: "Write docs" }, { id: 2, text: "Ship it" }];

  return (
    <div>
      <button on:click={() => ($todos = [...$todos].reverse())}>Reverse</button>
      <button on:click={() => ($todos = $todos.slice(1))}>Remove first</button>
      {/* As an action: starts with the element and stops when it is removed */}
      <ul use:animateList={{ enter: "rise", exit: "slide", stagger: 40 }}>
        <For each={$todos} key="id">{(todo) => <li>{todo().text}</li>}</For>
      </ul>
    </div>
  );
}
```

## Common mistakes

- Giving the container a CSS `transform` or heavy animation on its children of its own; the move animation sets a
  `transform` on moving children and would fight it.
- Expecting grandchildren to animate: only direct children of `container` are tracked.
- Using unstable keys so that `<For>` recreates all rows: every row is then "removed and added" instead of "moved".
  Give `<For>` a `key`.
- Forgetting to call the returned function when you call `animateList` by hand inside a component.
