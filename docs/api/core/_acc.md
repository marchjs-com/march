`_acc(f)` is a compiler output target: you never write it. The compiler emits it for a text part such as `{$count}` or
`{props.label}` when it cannot know at build time whether the expression is a signal (or computed) or a function that
renders nodes. At run time `_acc` answers that question: it returns `f` itself when `f` is a reactive accessor, and
`null` for anything else.

## When to use

You do not call `_acc` from app code. To read a value that may or may not be a signal, use `read(v)` from `march`. To
check, use `isReactive(v)`. `_acc` exists only so the generated code can choose between two ways of drawing a text
part.

## How it works

A template's dynamic parts (class, plain attributes and text) share one effect per element tree, which is cheap. A text
part may join that shared effect only when reading it creates no DOM nodes. A signal or a computed is safe: calling it
just returns a value. An arbitrary function is not: it may return elements, so it needs its own region (see `_st`).

Given source `<p>{props.label}</p>`, the generated code looks roughly like this:

```js
const a = _acc(props.label);           // the accessor, or null
let t = a ? _txt(parent, before)       // safe: an empty text node, filled by the shared effect
          : (insert(parent, props.label, before), null); // not safe: the value draws itself
```

`_acc` uses `isReactive`: only functions tagged by `signal()`, `computed()`, `reactive()` or the compiler's thunks
count. A plain arrow function does not, so it is treated as a render function.

## Parameters

- `f` — any value. Typically the first expression in a text part.

## Returns

`f` typed as `() => unknown` when it is a reactive accessor, otherwise `null`.

## Example

```ts
import { _acc, signal, computed } from "march";

const $n = signal(1);
_acc($n) === $n;                   // true: a signal is a reactive accessor
_acc(computed(() => $n() * 2));    // the computed itself
_acc(() => "x");                   // null: a plain function may render nodes
_acc("text");                      // null: not a function at all
```

## Common mistakes

- Calling `_acc` to unwrap a value in a component: it returns the accessor, not its value. Use `read(v)`.
- Passing a plain `() => $n()` and expecting it to be treated like a signal. Only tagged accessors qualify; wrap it with
  `reactive(fn)` if you need that.
