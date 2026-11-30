`selector(source)` answers "is **this** row the selected one?" cheaply. You give it a function that returns the current
selection and it returns `isSelected(key)`. A row that calls `isSelected(its id)` re-runs only when its own answer
flips (it becomes selected or stops being selected). Choosing one row in a list of a thousand wakes two rows, the old and
the new, not a thousand.

## When to use

- A list where exactly one (or one per key) item is "current": the selected row, the active tab, the open accordion
  item, the hovered card.
- Many rows each compare `$selected === row().id`. With a plain comparison every row's binding re-runs on every
  change; with `selector` only the two that changed do.
- A short list (a dozen items) does not need it; the plain comparison is fine and simpler.
- Many selected items at once: keep a `Set` in a signal and test `has(id)`, or use a store.

## How it works

`selector` creates an internal `effect` (owned by the current owner, so it stops with the component) that watches
`source`. When the value changes it notifies only the readers of the previous key and of the new key. `isSelected(key)`
called inside a binding, `computed` or `effect` subscribes *that code to that key only*; outside reactive code it just
returns the current answer. The subscription for a key is removed when its last reader goes away. The answer is
`equals(key, current)`.

## Parameters

- `source` (`() => T`): returns the current selection, for example `() => $selectedId`. It is read inside the internal
  effect, so any signal it reads counts.
- `equals` (`(key, value) => boolean`, default `Object.is`): how a key matches the selection. Give it a function when
  keys are objects or you want a loose comparison. It is used when the answer is computed, while which rows wake is
  decided by the key identity.

## Returns

`(key: T) => boolean`: the test function. Call it with each row's key.

## Example

```tsx
import { selector, For } from "march";

function Inbox(props: { mails: { id: number; subject: string }[] }) {
  let $selected = 0;
  // one selector for the whole list
  const isSelected = selector(() => $selected);

  return <ul>
    <For each={props.mails} key="id">
      {(mail) => (
        <li class:active={isSelected(mail().id)} on:click={() => { $selected = mail().id; }}>
          {mail().subject}
        </li>
      )}
    </For>
  </ul>;
}
```

## Common mistakes

- Creating a selector inside every row: create it once, outside `<For>`, and share the function.
- Calling `isSelected` once and storing the boolean (`const on = isSelected(id)` at setup in a non-reactive spot): it is a
  snapshot. Call it in the binding.
- Passing the value instead of a function (`selector($selected)`): `source` must be `() => $selected`.
