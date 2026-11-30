`compile(spec)` turns anything that can describe a mask into a real `Mask` object. It is what `TextInput mask`,
`use:mask`, `formatMask`, `unmask` and `maskInfo` call, so all of them accept the same inputs: a pattern string, an
array of literals and RegExps, an already built mask, a `{ mask, ...options }` object or a function of the raw value
(a dynamic mask).

## When to use

Almost never in app code; give the spec to the component or helper and it compiles it. Call it yourself when you want
the mask object (to read `mask.hint`, `mask.kind` or call `format` many times) or to check a spec early.

## How it works

- A mask object (anything with `format` and `insert`) is returned as it is.
- A function becomes `dynamic(fn)`. A string or an array becomes `pattern(spec)`. A `{ mask, ...opts }` object becomes
  `pattern(mask, opts)`.
- Results are cached by the spec: the same string, array or object compiles once. Inline object literals (`{ mask:
  "99", overwrite: true }` written in a render function) are a new object each time, so they compile each time; keep
  such specs in a constant. The cache is dropped when it passes 200 entries.

## Parameters

- `spec` — a `MaskSpec`.

## Returns

A `Mask` (`kind`, `format`, `parse`, `insert`, optional `check`, `toValue`, `hint`, `inputmode`…).

## Example

```ts
import { compile, pattern } from "march/mask";

const a = compile("(999) 999 99 99");
const b = compile("(999) 999 99 99");
a === b;                              // true: cached by the pattern text
compile(a) === a;                     // a built mask is returned as it is
compile({ mask: "AA-9999", overwrite: true }).kind;   // "pattern"
compile((raw) => (raw.startsWith("4") ? "9999 9999 9999 9999" : "9999 999999 99999")).kind; // "dynamic"

a.format("5551234567").text;          // "(555) 123 45 67"
```

## Common mistakes

- Compiling `{ mask: …, tokens: … }` inline on every render: pass a constant.
- Expecting a plain string to be a regular expression: a string is a pattern (`9`, `a`, `A`, `*`).
