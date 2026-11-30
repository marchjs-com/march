`_prop(el, tag, key, value)` is a compiler output target: it applies one JSX prop of any kind to an element of a
compiled template. Plain classes, events and attributes have smaller helpers (`_cls`, `_on`, `_attr`); `_prop` handles
the rest, and is what `h()` uses for every prop. You write props in JSX; you do not call `_prop`. A page whose templates
need only the small helpers does not load this code at all.

## What it handles

The `key` decides what happens. Sources that produce `_prop` calls:

- `ref={$el}` or `ref={fn}`: a signal receives the element (`.set(el)`), a function is called with it.
- `on:click|prevent|stop|once|self|capture|passive|trusted={fn}`: a direct listener with modifiers. An unknown modifier
  throws. Handlers run inside `batch()` and are removed when the owner is cleaned up.
- `bind:value`, `bind:checked`, `bind:group`, `bind:this` with a signal (`bind:value={$name}`): keeps a form control and a
  signal in sync both ways. `value` of a `number` / `range` input writes a number (`null` when empty); `bind:group`
  works with radio (a value) and checkbox (an array).
- `class:name={cond}`: toggles one class.
- `use:action={arg}`: calls `action(el, arg)` once; if it returns a function, or an object with `destroy()`, that runs on
  cleanup.
- `transition:fade|slide|scale={opts}` (and the ones `march/motion` registers): animates enter and leave.
- `sx`: March's style prop; `style={{ … }}`: an object of CSS properties. A style string throws (CSP).
- `value`, `checked`, `selected`, `indeterminate`, `muted`: set as DOM properties, not attributes.
- Namespaced props such as `when:mobile` or `command:save` that a manager registered.
- Everything else falls back to `_attr`.

`innerHTML`, `outerHTML`, `dangerouslySetInnerHTML` and `srcdoc` throw: March does not offer an HTML-string escape hatch.

## Parameters

- `el` — the element.
- `tag` — its lower-case tag name.
- `key` — the prop name as written.
- `value` — the prop value (a function is treated as reactive for classes, attributes and properties).

## Example

```tsx
export function NameField() {
  let $name = "";
  let $focused = false;
  // Each prop below reaches _prop: bind:value, class:focused, on:focus|passive and use:autofocus
  return (
    <input
      bind:value={$name}
      class:focused={$focused}
      on:focus|passive={() => ($focused = true)}
      on:blur={() => ($focused = false)}
      use:autofocus
    />
  );
}
const autofocus = (el: HTMLElement) => el.focus();
```

## Common mistakes

- `bind:value={name}` with a plain variable: it needs a signal (a `$` variable) and throws in development otherwise.
- `style="color: red"`: use `style={{ color: "red" }}` or `sx`.
