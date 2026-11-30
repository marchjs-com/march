`notForYouVerdict` writes the default verdict sentence of `NotForYou`: the line under the list that sums up how many of
the "not for you" statements the visitor has struck out. `NotForYou` uses it when you do not pass your own `verdict`. It is
exported so you can reuse its wording inside a custom `verdict` (for example to add something to it) or show the same
sentence elsewhere.

## When to use

- A custom verdict that keeps the standard wording in the ordinary cases:
  `verdict={(n, total) => n === total ? "Welcome aboard" : notForYouVerdict(n, total)}`.
- Reading the sentence in tests: `notForYouVerdict(0, 4)`.
- You do not need it for the normal case; `NotForYou` already calls it.

## How it works

It takes the number `n` of lines struck out and the `total` number of lines, and returns a translated string (it uses the
active language, like the rest of the block):

- `n` is 0: "Strike out the lines that are not you." (a prompt).
- `n` is `total` or more: "None of these is you. Good: read on."
- anything in between: "2 of 4 still apply. Worth a closer look before you decide." (`total - n` of `total`).

The text is produced when you call the function; inside `NotForYou` it is called again after every tap, so it is always
current.

## Parameters

- `n` — how many lines are struck out.
- `total` — how many lines there are.

## Returns

A `string` in the active language.

## Example

```tsx
import { NotForYou, notForYouVerdict } from "march/landing";

console.log(notForYouVerdict(0, 4)); // "Strike out the lines that are not you."
console.log(notForYouVerdict(2, 4)); // "2 of 4 still apply. Worth a closer look before you decide."
console.log(notForYouVerdict(4, 4)); // "None of these is you. Good: read on."

function Block() {
  return <NotForYou
    check
    items={[{ text: "You need a desktop app" }, { text: "You need on-premise hosting" }]}
    // keep the standard wording, add a call to action when nothing applies
    verdict={(n, total) => n === total ? <a href="/start">Nothing applies: start free</a> : notForYouVerdict(n, total)}
  />;
}
```

## Common mistakes

- Passing the count of lines that still apply: the first argument is the struck-out lines, not the remaining ones.
- Expecting HTML: it returns plain text.
- Calling it once at module load for a page that changes language later: call it where it is shown, so it follows the
  language.
