`pipe(name, fn)` registers a **formatting function** that JSX can call with the `|` operator. After
`pipe("initials", (name) => …)`, you can write `{user.name | initials}` in any `.jsx` file. March ships ready-made pipes
(`date`, `money`, `percent`, `bytes`, `relative`, `upper`…); `pipe` is how you add your own, or replace one.

## When to use

- A display format you use in many templates: a currency your company writes in a special way, a status label, a
  short id, initials.
- Changing how a built-in pipe works app-wide (register the same name again).
- Formatting once, in code: just call a function.
- A pipe is for **showing** a value. Do not use it to filter or sort data; its result is meant for text.

## How it works

The compiler turns `{value | name(arg1, arg2)}` into a call `applyPipe("name", value, arg1, arg2)` inside the live
binding. At run time `applyPipe` finds the function you registered under `name` and calls it with
`(value, ...args)`. Because the call is inside the binding, anything the pipe reads that is reactive is tracked:
the built-in pipes read the `locale` signal, so `{price | money("EUR")}` re-formats when `setLocale` runs, and your
own pipe can do the same by reading `locale()`.

- Names must match `/^[a-zA-Z_]\w*$/` (letters, digits and `_`, not starting with a digit); anything else throws.
- Registering an existing name **replaces** it. The registry is global to the page, so register at startup, before the
  first render that uses it.
- An unknown name throws `March: unknown pipe "name"` when the binding first runs.
- Pipes can return any value (a string, a number, even a node). The built-in text pipes return strings.

## Parameters

- `name` (`string`): the word after `|` in JSX.
- `fn` (`(value, ...args) => unknown`): receives the value on the left and the arguments in the parentheses. Give each
  argument a default so `{x | pipe}` and `{x | pipe(2)}` both work.

## Returns

Nothing (`void`).

## Example

```tsx
import { pipe, locale } from "march";

// {name | initials}  ->  "AL" for "Ada Lovelace"
pipe("initials", (v: unknown) =>
  String(v ?? "").split(/\s+/).filter(Boolean).map((w) => w[0]!.toLocaleUpperCase(locale())).join(""));

// {score | stars(5)}  ->  "★★★☆☆" for 3
pipe("stars", (v: unknown, max = 5) => "★".repeat(Number(v)) + "☆".repeat(max - Number(v)));

function Row(props: { user: { name: string; score: number } }) {
  return <li>
    <span class="avatar">{props.user.name | initials}</span>
    {props.user.name} <small>{props.user.score | stars(5)}</small>
  </li>;
}
```

## Common mistakes

- Registering after the first render: the earlier bindings already threw "unknown pipe".
- Putting side effects in a pipe: it re-runs whenever its inputs change.
- Expecting a pipe to work in `.ts` files without the compiler: outside JSX, call the function or `applyPipe("name", value)`.
- Reading signals through `.peek()` inside the pipe: the output will not follow them.
