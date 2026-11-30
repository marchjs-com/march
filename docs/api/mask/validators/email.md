`email(value)` answers one question: does this text have the shape of an e-mail address? It is a plain function that
returns `true` or `false`, with no DOM and no signals, so it runs in a form, a server handler or a table cell alike.

## When to use

- Checking an address in your own code (a submit handler, a CSV import, a server route): **email**.
- A field that checks while the user types: the `email()` mask from `march/mask/presets`, which uses this function.

## Parameters and returns

`value` can be anything; `null`, `undefined` and numbers are turned into text. The text is trimmed first. It returns `true`
when it is at most 254 characters long, has one `@` with at least one character before it, a domain with a dot, a last part of
at least two characters, none of whitespace, quotes, brackets, `,` `:` `;` `<` `>` or a backslash, and no `..` anywhere.
Everything else is `false`.

The check is deliberately simple. It accepts `a@b.co` and `first.last+tag@mail.example.com`, and rejects `a@b`, `a b@c.de`
and `a@@c.de`. It never contacts a server: an address of the right shape may not exist. The only proof is to send a message and
let the owner confirm it.

## Example

```ts
import { email } from "march/mask/validators";

email("ada@example.com");   // true
email("  ada@example.com ");// true: spaces around are trimmed
email("ada@example");       // false: no dot in the domain
email("ada@@example.com");  // false

// in a submit handler
function submit(form: { mail: string }) {
  if (!email(form.mail)) return { error: "Enter a valid email address" };
  return { ok: true };
}
```

## Common mistakes

- Lower-casing is not part of the check; do it before saving or comparing.
- Rejecting valid unusual addresses is a trade-off of simple checks; if you must accept everything legal, only confirm by mail.
