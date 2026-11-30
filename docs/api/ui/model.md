`model(props, default)` is what a form control calls to get its value. A control such as a text input can be used in
four ways: with `bind:value={$name}`, with a signal as `value`, with a live `value` and an `onChange` handler, or with a
plain starting `value` and nobody tracking it. `model` hides that difference: it returns a getter and a setter that work
in all four, so the control's code is written once. You need it only when you write your own control.

## When to use

- Writing a custom input component that should accept `bind:value`, `value`, `onChange` and a plain starting value like
  every March control (`TextInput`, `Select`, `ColorPicker`…).
- Using a control: you never call it; you just pass `bind:value` or `value`.
- A component with simple one-way props (a label, a size): read `props.x` directly; `model` is for values the
  component also changes.

## How it works

`model` looks at how the caller gave the prop `name` (default `"value"`) and picks a source:

| Caller wrote | Source of the value | What `set` does |
|---|---|---|
| `bind:value={$x}` or `value={$x}` compiled as a live getter | the getter | calls `setValue(v)` (written by `bind:`), then `onChange(v)` |
| `value={someSignal}` (a signal object) | that signal | writes the signal, then `setValue` / `onChange` |
| `value="x"` (a plain value) or nothing | a private signal starting at that value | updates it (the control keeps its own state, uncontrolled), then `onChange` |

The getter returns the default when the value is `null` or `undefined`. The private signal is created with `equals:
false`, so setting the same value again still notifies. For another prop name, the setter is looked up as `set` plus
the capitalised name (`name = "page"` → `setPage`).

## Parameters

- `props` — the component's props object (not a copy: the getters on it must stay live).
- `def` — the value used while the prop is empty (`""`, `0`, `[]`…). Also the starting value when the caller gave none.
- `name` — which prop to model; default `"value"`.

## Returns

A tuple `[get, set]`. `get()` is reactive when read in a binding or effect. `set(v)` updates whatever source the
caller provided and then calls their `onChange(v)`.

## Example

```tsx
import { model, type ControlProps } from "march/ui";

// a stepper: works with bind:value, value + onChange, or a starting value
function Stepper(props: ControlProps<number> & { step?: number }) {
  const [get, set] = model(props, 0);
  const step = () => props.step ?? 1;
  return <div class="stepper">
    <button type="button" on:click={() => set(get() - step())}>−</button>
    <output>{get()}</output>
    <button type="button" on:click={() => set(get() + step())}>+</button>
  </div>;
}

// let $qty = 1;   <Stepper bind:value={$qty} />
```

## Common mistakes

- Destructuring `props` before calling `model(props, …)`: it needs the original object to see which kind of prop it is.
- With a live `value` getter but no `onChange` or `bind:`, `set` cannot change the source: the control looks stuck.
  The parent has to write the new value back.
- Reading `props.value` directly next to `model`: you bypass the default and the private state. Always use `get()`.
