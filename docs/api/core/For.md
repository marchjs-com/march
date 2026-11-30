`For` draws **one block of content per item of a list**, and keeps the list in step with the data. When the array
changes it adds the rows that are new, removes the ones that are gone, moves the ones that changed place, and leaves the
others alone. It is March's loop; use it instead of `items.map(...)` whenever the list can change.

## When to use

- Any list that changes while the page is open: todos, messages, search results, table rows.
- A list from a signal: `<For each={$todos} key="id">`.
- A list that never changes (a fixed menu): `items.map(...)` is fine, but `For` costs little.
- An "empty" message: the `fallback` prop.
- Showing something else when a condition holds: `If`; picking one of several: `Switch`.

## How it works: the mental model

`For` creates a **row** for each item. A row is a small owner: the DOM nodes of that item, plus every effect, listener and
child component made inside it. Rows are identified by a **key**. When `each` produces a new array, March matches the new
items to the old rows **by key**:

- same key → the row is kept, its nodes stay in the page, and only its `item` and `index` update. Whatever in the row
  reads `item()` updates; nothing else is redrawn. State inside the row (a text input's value, a component's signals,
  scroll position) survives.
- new key → a row is created (your children function runs once for it).
- key gone → the row is disposed: effects and `onCleanup` run, DOM removed.
- order changed → the fewest necessary DOM moves are done (not every row).

Without a `key`, the key is **the item itself** (compared with `===`). That is right for strings and numbers; for
objects pass a stable id, because replacing an object (a new copy from the server) with the same id should *update* a row,
not recreate it.

The children function runs **once per row** and receives two **accessors**, `item` and `index`: call them to read
(`item().title`, `index()`). They are signals, so `{item().title}` stays live if that row's item is replaced by an object
with the same key. If you write a function with a single parameter, `(item) => …`, no index signal is created for the row,
which saves memory on long lists.

`each` may be an array, a signal or a function returning one; `null` / `undefined` count as empty.

## Props

- `each` — the list: array, signal or function. Required.
- `key` — a property name (`"id"`) or a function `(item) => key`. Default: the item itself. Keys must be unique in the list.
- `children` — the row function `(item, index) => content`. Required; a missing function throws in development.
- `fallback` — shown while the list is empty.
- `animate` — with `march/motion` loaded, moves and enters are animated (FLIP); removed rows leave at once (use `transition:` for a leave animation). Turns off some fast paths.

## Example

```tsx
import { For } from "march";

type Todo = { id: number; title: string; done: boolean };

function TodoList(props: { todos: Todo[]; toggle: (id: number) => void }) {
  return <ul>
    <For each={props.todos} key="id" fallback={<li class="empty">Nothing to do</li>}>
      {/* item and index are accessors: call them */}
      {(todo, index) => <li class:done={todo().done}>
        <span>{index() + 1}.</span>
        <label>
          <input type="checkbox" checked={todo().done} on:change={() => props.toggle(todo().id)} />
          {todo().title}
        </label>
      </li>}
    </For>
  </ul>;
}
```

## Common mistakes

- Writing `{(todo) => <li>{todo.title}</li>}`: `todo` is a function; use `todo().title`.
- Not providing `key` for objects: after a refetch, every row is recreated and loses its state, because the new objects are
  not `===` the old ones.
- Duplicate keys: rows are matched to the wrong items; make keys unique.
- Mutating the array in place (`todos.push(x)`): March sees the same array. Replace it (`$todos = [...$todos, x]`).
- Reading `item()` once outside JSX (`const t = todo()`) and expecting it to follow: read it where you display it.
