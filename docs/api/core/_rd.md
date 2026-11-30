`_rd()` is a compiler output target: it returns how many tracked signal reads have happened so far, in any computation.
The compiler wraps parts of a template's shared effect with two calls to `_rd()` (before and after) to learn whether a
part read any signal at all. You do not call it.

## Why it exists

A compiled element tree gathers its class, attribute and text parts into one effect. On the first run each part is
executed once. If a part read no signal (`{props.label}` where `props.label` is a constant, or `title="x"`), running it
again would be wasted work, and as a separate effect it would never run again. The compiler therefore keeps a bit per
part in a mask. On the first run it does:

```js
if (mask & 1) {
  if (first) before = _rd();            // reads so far
  _scl(el, value(), prev);              // run the part
  if (first && before === _rd()) mask ^= 1;  // nothing was read: never run this part again
}
```

If the count did not move, the part is static and its bit is cleared. Later runs, started by a signal that some other
part reads, skip it.

## How it works

`track()` (the function that subscribes the running computation to a signal) increments a module-level counter on every
tracked read, whether or not the subscription was new. `_rd()` returns that counter. It is a plain number read, with no
allocation, which matters because it runs per part of every row of a list.

## Returns

The number of tracked reads made so far since the program started (it only grows). Compare two values; the absolute
number means nothing.

## Example

```ts
import { _rd, signal, effect } from "march";

const $a = signal(1);
effect(() => {
  const before = _rd();
  const x = $a();               // a tracked read
  console.log(_rd() - before);  // 1: the effect read one signal
});

const before = _rd();
$a.peek();                      // untracked: peek does not count
console.log(_rd() - before);    // 0
```

## Common mistakes

- Using `_rd` to count your own dependencies in app code: reads inside `untrack()`, or outside any computation, do not
  count; and other computations' reads run in between if you call other code. It is a compiler tool.
