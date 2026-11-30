`affix(props, el)` is a small building block that wraps an input element with optional text or icons on its left and right
inside one shared frame: a currency sign before a number (`₺ 120`), a unit after it (`72 kg`), `https://` before a web
address. TextInput, NumberInput, PasswordInput and the other text-like inputs call it internally, which is why they all
accept `prefix` and `suffix`. It is exported for people who write **their own** input component and want the same look.

## When to use

- In app code you almost never call it: give `prefix` / `suffix` to `TextInput`, `NumberInput`, `MoneyInput`… instead.
- Writing a custom input component that should look and behave like the built-in ones: wrap its element with `affix(props, el)`.

## Parameters

- `props`: an object with `prefix`, `suffix` (text or any node, rendered inside the frame before and after the control) and
  `class` (extra classes, put on the wrapper). It is typed `AffixProps`, so your own props interface can extend it.
- `el`: the control's DOM node (usually the `<input>`).

## Returns

`el` itself, untouched, when neither `prefix` nor `suffix` is set. Otherwise a `<span class="m-affix">` that holds the
prefix, the control and the suffix, in that order, with `m-affix-text m-affix-prefix` and `m-affix-text m-affix-suffix`
classes on the two text parts. Remember that the return value may be the input or the wrapper, so attach refs and
events to `el` before calling `affix`, not to the result.

## How it works

The wrapper is built once. Each text part is a small function, so if `props.prefix` is read through a getter (a signal, as
March props are) the part appears or disappears reactively. Note that whether a wrapper exists at all is decided when
`affix` runs: a prefix that is empty at that moment, and filled later, produces no wrapper.

## Example

```tsx
import { affix, type AffixProps } from "march/ui";

// A tiny custom input that behaves like TextInput regarding prefix / suffix
interface WeightInputProps extends AffixProps { value: number; onInput: (n: number) => void }

export function WeightInput(props: WeightInputProps) {
  const input = <input type="number" value={() => props.value} on:input={(e) => props.onInput(+e.target.value)} />;
  return affix(props, input as Node);
}

// <WeightInput value={$kg} onInput={(n) => ($kg = n)} suffix="kg" />
```

## Common mistakes

- Supplying a prefix only after the first render and expecting the frame to appear; supply it up front (an empty string
  counts as "given": it creates an empty text part).
- Using it for decoration outside inputs: it is made for one control plus its short text, not for general layout.
