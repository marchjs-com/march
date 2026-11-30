`isReactive(v)` answers one question: **is `v` a live value that March should read through a function call?** It returns
`true` for signals, computeds, the thunks the compiler generates for JSX expressions, and anything wrapped with
`reactive()`. It returns `false` for plain values and for ordinary functions (such as an event handler).

## When to use

- You write a component or helper that accepts "a value or a signal" and needs to read it correctly:
  `isReactive(v) ? v() : v`. (`read(v)` from `march` does exactly this; prefer it.)
- You need to tell a *live value* from a *callback*. Both are functions, but only the first should be called to get a value.
- Library code: deciding whether to subscribe (inside an effect) or to use a value once.
- In ordinary app code you rarely need it: JSX props arrive as getters, so `props.size` is already the current value.

## How it works

March marks reactive functions with a hidden flag (a symbol, `Symbol.for("m.reactive")`, so it also works across copies of
March). `signal()`, `computed()`, list cells and `reactive(fn)` set it; `isReactive` only checks it. It does **not**
call the function and does **not** inspect what the function reads.

So an arrow function you write by hand, `() => $count * 2`, is **not** reactive for `isReactive`: it is a plain function.
The compiler uses `reactive()` for the expressions it turns into bindings, which is why `{$count * 2}` in JSX is live and a
hand-written arrow passed as a prop is a callback. When you want to hand a function over as a live value, wrap it:
`reactive(() => $count * 2)`, or use `computed`.

It is a type guard: when it returns `true` TypeScript narrows the value to `() => unknown`.

## Parameters

- `v` — any value.

## Returns

`boolean`.

## Example

```tsx
import { isReactive, reactive, signal } from "march";

// accepts a number, a signal or a live expression
function Badge(props: { count: number | (() => number) }) {
  // read live each time the binding runs, so a signal keeps the text updated
  const text = () => (isReactive(props.count) ? props.count() : props.count);
  return <span class="badge">{text()}</span>;
}

const total = signal(3);
<Badge count={5} />;                           // plain value
<Badge count={total} />;                       // signal
<Badge count={reactive(() => total() * 2)} />; // live expression (March hands the component its value)
```

## Common mistakes

- Expecting `isReactive(() => $x)` to be `true`: only functions March (or `reactive()`) marked are.
- Calling a callback because it is a function: use `isReactive` (or `typeof v === "function"` only for event handlers).
- Treating `isReactive(v)` as "the value will change": a computed over constants is reactive and never changes.
