`typed<typeof en>()` gives you a translator function that TypeScript checks against your English catalog: only keys that
exist are accepted, and the values you pass must cover every variable the message mentions. A typo in a key, or a forgotten
`{n}`, becomes a compile error instead of a blank string at runtime. At runtime it is the same `t(key, vars)`; the
safety is entirely in the types.

## When to use

- You keep messages as a typed object (usually the source language) and want completion and checking: **typed**.
- Key-less code written with tagged templates (``t`Hello ${x}` ``): there are no keys to check, so you do not need it.
- Plain `t("key", vars)` is fine for small apps or prototypes.

## How it works

`typed<M>()` takes the shape of a catalog as its type argument (`M extends Record<string, string>`) and returns a
function `(key, ...args)`. `key` must be one of `keyof M`. The type of the message at that key is parsed by
`VarsOf`: it reads every `{name}` and `{name, plural, …}` (also inside nested branches) and builds the set of names. If the
set is empty, the function takes no second argument; otherwise it requires `{ name: unknown, … }` with all of them.
For the catalog to carry exact strings, declare it with `as const` so the message texts stay literal types; the
returned function calls `t(key, args[0] ?? {})`, so reactivity and fallback behave exactly like `t`.

## Parameters

- type argument `M` — the catalog type, `typeof en` of an `as const` object.
- no runtime parameters; the returned function takes `(key, vars?)`.

## Returns

A function `(key, ...args) => string`. Inside JSX or an effect it re-runs when the locale changes, like `t`.

## Example

```ts
import { messages, typed, setLocale } from "march/i18n";

const en = {
  "greet": "Hello, {name}!",
  "cart.items": "{n, plural, =0 {Empty} one {# item} other {# items}}",
  "close": "Close",
} as const;

messages("en", en);
const tt = typed<typeof en>();

tt("close");                          // ok: no variables
tt("greet", { name: "Ada" });         // ok
tt("cart.items", { n: 3 });           // ok
// tt("greet");                       // error: variables required
// tt("clos");                        // error: unknown key
```

## Common mistakes

- Leaving off `as const`: every message becomes plain `string`, no variables are found and the call needs no arguments.
- Expecting other languages to be checked: only the catalog you pass as the type is; make the others
  `Record<keyof typeof en, string>` yourself.
- Expecting `typed` to register the messages; it does not, use `messages()` or `loadLocale()`.
