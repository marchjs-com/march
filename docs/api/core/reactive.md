`reactive(fn)` marks a function as **live**: "call me to get a value, and call me again whenever the signals I read
change". It returns the same function, tagged. March decides what to do with a function it finds in a prop or child
by looking for that tag (`isReactive`). Signals and computeds are tagged for you, so in app code you almost never need
this. It exists for two readers: the **compiler**, which wraps non-constant JSX expressions (`{$count + 1}`,
`title={user.name}`) it hands to components in `reactive(() => …)`, and people who build elements by hand with `h()`.

## When to use

- Writing `h("p", null, reactive(() => user().name))` without JSX: the function child is a live text node.
- Passing a getter as a prop of a component made with `h()`, so the component re-reads it when it changes.
- In `.jsx` files: never. Write `{user.name}` and the compiler adds the tag where it is needed.
- A plain function must stay a plain function (an event handler, a render callback `(item) => …`): do **not** tag it.
  Untagged functions are treated as callbacks or render functions, not as values to watch.

## How it works

`reactive(fn)` sets a hidden flag on `fn` and returns `fn` itself (no wrapper, no copy), so `reactive(f) === f`.
`isReactive(v)` is true only for functions carrying that flag: signals, computeds, and anything you tagged. Consumers
such as `insert` and the attribute binders use that test to choose between "write this value once" and "run this
function inside an effect and write its result every time it changes". Calling a tagged function is exactly calling
the original; the tag does not change what it does.

## Parameters

- `fn`: any function. It is mutated (the flag is added) and returned. It must work when called with no arguments.

## Returns

The same function, typed as it came in.

## Example

```tsx
import { h, signal, reactive, render } from "march";

const $count = signal(0);

// the child is tagged, so the text node updates when $count changes
const view = h("button", { onClick: () => $count.update((n) => n + 1) },
  "Clicked ", reactive(() => $count()), " times");

render(() => view, document.getElementById("app"));
// click: the text becomes "Clicked 1 times"; the button itself is not rebuilt
```

## Common mistakes

- Tagging an event handler or a `(item) => …` render function: it would be called as a value getter, with no
  arguments.
- Expecting `reactive(() => $x.peek())` to update: `peek` does not subscribe, so the function never re-runs.
- Calling `reactive` on something that is not a function: it only sets a property; nothing becomes live.
- Writing it in JSX by hand: the compiler already does it; a second layer only adds work.
