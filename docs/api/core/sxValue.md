`sxValue(v)` is the small function the **compiler** wraps around an `sx` prop that is not a plain literal object, for
example `sx={$layout}` or `sx={cond ? a : b}`. It converts whatever the prop holds into a class string: an object goes
through `sx()`, a function is called and its result converted, a string is used as it is. You normally never write it;
it is exported so the compiled code of an app can import it. In app code call `sx()` or write the `sx` prop.

## When to use

- Never in `.jsx`: write `sx={{ p: 2 }}` or `sx={$layout}` and the compiler uses `sxValue` where needed.
- Hand-written `h()` code that must accept the same inputs as the JSX `sx` prop: `sxValue(props.sx)`.
- A literal object is resolved at build time and does not call this at all; for a one-off class string in code use `sx(obj)`.

## How it works

The compiler resolves `sx={{ p: 2 }}` to class names while building. For anything it cannot resolve at build time it
imports `sxValue` and wraps the prop in a live binding, so the class list updates when a signal inside changes. The
resolver lives here, apart from `h()`, so apps that never use a dynamic `sx` do not carry it.

`sxValue(v)`:

1. if `v` is a function, calls it and runs the result through `sxValue` again (a signal, a getter that returns an object,
   even a function returning a function);
2. if the result is a string, returns it unchanged (so `sx="m-p-2"` or a ready class string passes through);
3. otherwise treats it as an object (or `null`) and returns `sx(v)`, which **throws** on an unknown key or an out-of-range
   value.

Because the call happens in a binding, reading signals inside it makes the classes live.

## Parameters

- `v` (`unknown`): an `sx` object, a string, `null`, or a function (signal / getter) returning one of those.

## Returns

`string`: class names.

## Example

```tsx
import { sxValue, signal, h } from "march";

const $layout = signal<{ p: number; flex?: string }>({ p: 2 });

// what the compiler emits for <div sx={$layout}>, written by hand
const el = h("div", { class: () => sxValue($layout) }, "Hello");

$layout.set({ p: 4, flex: "col" });   // the class becomes "m-p-4 m-flex-col"

sxValue("m-p-1");          // "m-p-1" (strings pass through)
sxValue(() => ({ gap: 2 })); // "m-gap-2"
```

## Common mistakes

- Writing it into JSX: the compiler already does; `sx={$layout}` is enough.
- Passing a signal to `sx()` directly: that function wants a plain object; `sxValue` handles functions.
- Expecting invalid tokens to be ignored: they throw, as with `sx`.
