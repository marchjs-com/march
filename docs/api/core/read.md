`read(v)` gives you the current value of something that is *either* a plain value *or* a live one (a signal, a
computed, a compiler getter). If `v` is live it calls it and returns the result; otherwise it returns `v` as it is. It
lets a function accept `size="lg"` and `size={$size}` with the same line of code.

## When to use

- Writing a helper or component in TypeScript that takes `T | (() => T)` props and must work with both.
- You do not know in advance whether a caller passed a constant or a signal: `read(props.size) ?? "md"`.
- You want the plain value of a signal-or-not argument: for a signal you already know about, call it, `count()`.

In JSX files you usually do not need it: props are getters, and `props.size` already returns the current value.

## How it works

`read` checks `isReactive(v)` (true for signals, computeds and functions tagged with `reactive`) and calls the function
if so. A **plain function** is not live, so `read(() => 1)` returns the function itself, not `1`; this keeps event
handlers and render callbacks from being called by accident. Because the call happens inside whatever is running (an
effect, a binding, a `computed`), reading a signal through `read` subscribes that code to it exactly as `count()`
would. Called in an event handler or at the top level of a component, it simply returns the value once.

## Parameters

- `v` (`T | (() => T)`): a value or a live accessor.

## Returns

`T`: the value, or the result of calling the accessor.

## Example

```tsx
import { read, signal, computed, type Accessor } from "march";

type MaybeLive<T> = T | Accessor<T>;

// a helper that accepts a number or a signal of a number
function clamp(value: MaybeLive<number>, max: MaybeLive<number>): number {
  return Math.min(read(value), read(max));
}

const $n = signal(120);
clamp(80, 100);        // 80
clamp($n, 100);        // 100 (reads the signal)
const capped = computed(() => clamp($n, 100));   // re-evaluates when $n changes
$n.set(40);
capped();              // 40
```

## Common mistakes

- Passing a plain arrow function and expecting it to be called: `read(() => 5)` returns the function. Wrap it with
  `reactive(...)` or use a signal / `computed`.
- Calling `read(x)` once at setup and keeping the result: it is a snapshot. Call it where the value is used (inside
  JSX, a `computed` or an `effect`) to stay live.
- Using it on a value that is always a signal: call it directly, `x()`; `read` is for the "either" case.
