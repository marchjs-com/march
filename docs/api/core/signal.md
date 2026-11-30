`signal(value)` creates a **signal**: a box that holds one value and tells March who is reading it. Everything reactive
in March is built on it. When you write the box, only the places that read it run again: a text node, an attribute, a
`computed`, an `effect`. Nothing else re-runs and no component function is called a second time. In `.jsx` files you
rarely type `signal(` yourself: `let $count = 0` is compiled to `const $count = signal(0)`, and
`const $double = $count * 2` becomes a `computed`. In plain `.ts` / `.js` files, or when you need the options below,
you call `signal` directly.

## When to use

- State that changes over time and is shown or reacted to: a counter, an input's text, "is the menu open", the selected
  row. In JSX files prefer `let $x = …`; it is the same thing with less to write.
- A derived value that follows other signals: use `computed(() => a() * 2)`, not a second signal you keep in sync by
  hand.
- A side effect that must follow a signal (save to storage, call an API): `effect(() => …)`.
- A big object whose fields change one by one (a form, a cart): a **store** (`store({ … })`) tracks each field on its
  own; a signal tracks the whole value.
- A value you only pass around and never watch: a plain variable.

## How it works

A signal is a function with three helpers. You **read** it by calling it, `count()`. If the call happens while March is
running a binding, a `computed` or an `effect`, that code is remembered as a *subscriber* of the signal. You **write**
it with `count.set(next)` or `count.update((v) => v + 1)`; every subscriber is then scheduled and runs once, in
order, before `set` returns (unless you wrapped the writes in `batch`, which defers them to the end of the batch).
`count.peek()` reads the value **without** subscribing.

- **Equality.** A write whose new value is equal to the current one is ignored: nothing runs. Equal means `Object.is`
  by default, so `0`, `"a"` and the same object reference are "unchanged". Pass `equals` to change that.
- **Objects and arrays are compared by reference.** `list.update((l) => (l.push(x), l))` hands back the same array, so
  nothing happens. Create a new one: `list.set([...list(), x])`. This is why the guide says "replace, don't mutate".
- **No cleanup is needed.** A signal is plain memory. Subscribers belong to the owner that created them (a component,
  an `<If>` branch, a `<For>` row) and are disposed with it; the signal itself is garbage collected when nothing
  refers to it.
- **Writing inside a `computed`** is a mistake: a computed must only calculate. In development March logs a warning;
  put the write in an `effect` or an event handler.

## Parameters

- `value` (`T`): the initial value. It is stored as given; March never copies it.
- `opts.equals` (`false | (a, b) => boolean`): how to decide that a write changed nothing. A function returns `true`
  for "same, skip". `false` means every write notifies, even with the same value; use it when you mutate an object in
  place and then call `set` with it.
- `opts.name` (`string`): a label that shows up in the development warning and tools (`displayName`).

## Returns

A `Signal<T>`: callable `()` that reads and tracks, plus `.set(v)` (returns `v`), `.update(fn)` (returns the new
value), `.peek()` and the flag `.signal === true`. `set` is a closure and can be passed around unbound
(`onChange={count.set}`).

## Example

```tsx
import { signal, computed, effect, batch } from "march";

// plain-TS form; in a .jsx file this is just `let $count = 0`
const count = signal(0);
const label = computed(() => (count() === 1 ? "1 click" : `${count()} clicks`));

// runs now and again after every change of count
const stop = effect(() => { document.title = label(); });

count.set(1);
count.update((n) => n + 1);   // 2
batch(() => { count.set(10); count.set(11); });   // subscribers run once, with 11

// a signal that always notifies, e.g. after mutating an object in place
const model = signal({ items: [] as string[] }, { equals: false, name: "model" });
model().items.push("a");
model.set(model());   // without equals:false this would be ignored

stop();   // detach the effect
```

## Common mistakes

- Mutating instead of replacing: `$items.push(x)` on a `let $items = []` signal does nothing visible. Write
  `$items = [...$items, x]`.
- Reading with `peek()` where you want a live value: `title={$name.peek()}` is read once and never updates.
- Destructuring a signal's value early (`const { name } = user()` at the top of a component) freezes it for that run;
  read `user().name` where it is displayed.
- Writing a signal inside the `computed` that reads it: the graph cannot settle; use an `effect`, or make one signal
  the source and derive the other from it.
