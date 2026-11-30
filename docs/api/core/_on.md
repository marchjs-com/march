`_on(el, name, handler)` is a compiler output target: it attaches a plain event handler to an element. The compiler emits
it for camel-case event props without modifiers, `onClick={fn}`, `onInput={fn}`, `onKeyDown={fn}`. (The colon form
`on:click|prevent={fn}` goes through `_prop`, which supports modifiers.) `h()` uses it too. You write the JSX prop; you
do not call `_on`.

## When to use

Not by hand. In JSX write `onClick={…}` for the common case, or `on:click|prevent|once={…}` when you need a modifier or a
direct listener.

## How it works

`_on` does two different things depending on the event and where the element lives:

- **Delegated** (events `click`, `dblclick`, `input`, `keydown`, `keyup`, on an element inside a tree mounted with
  `render()`): the handler is stored on the element, and one listener per event type on the document runs it. The walk
  goes from the real target up through the parents in bubble order; `stopPropagation()` stops it; `e.currentTarget` is
  the element that owns the handler, as with a direct listener. This saves one listener per element, which matters in a
  list of thousands of rows. There is nothing to remove: the handler goes away with the element.
- **Direct** (any other event, or no `render()` tree): `addEventListener` on the element. The listener is removed when
  the owner (the component) is cleaned up.

In both cases the handler is called with `this` set to the element and inside `batch()`, so several signal writes in a
handler update the page once. A `null`, `undefined` or `false` handler is ignored. In development anything else that is
not a function throws a `TypeError`.

## Parameters

- `el` — the element.
- `name` — the lower-case event name without `on` (`"click"`).
- `handler` — a function `(event) => void`.

## Example

```tsx
export function Counter() {
  let $n = 0;
  return (
    <div>
      {/* onClick: delegated; both writes below cause one update */}
      <button onClick={() => { $n++; $n++; }}>Add two</button>
      {/* on:pointerenter: a direct listener, for an event that is not delegated */}
      <span on:pointerenter={() => console.log("hover")}>{$n}</span>
    </div>
  );
}
```

## Common mistakes

- Passing a call (`onClick={save()}`) instead of a function (`onClick={save}`): the handler must be a function or it
  throws in development.
- Relying on `e.stopPropagation()` to stop an ancestor's `on:click` direct listener: delegated handlers run from the
  document, after direct listeners on the way up have already run. Use the same form on both elements.
