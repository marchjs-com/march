`email()` is a mask for an e-mail address field. It does not reshape the text like a phone mask; it keeps spaces out,
limits the length, and reports a message when the finished text does not look like an address.

## When to use

- An e-mail input where you want the shape checked while the user types: **email**.
- Only a hint for the keyboard and autofill, no checks: `TextInput type="email"`.
- The check on its own (a server, a pipe): `email` from `march/mask/validators`.

## How it works

It is a text mask. Any character except whitespace is accepted, at most 254 characters (the address limit). The keyboard
is the e-mail keyboard (`inputmode="email"`) and the autofill hint is `email`. The error "Enter a valid email address"
comes from the validator: one `@`, something before it, a domain with a dot and a top-level part of at least two
characters, no spaces, quotes or brackets, no `..`. The field is complete when it passes.

The domain (the part after the last `@`) is turned to lower case as the user types, because domains are case-insensitive;
the part before the `@` is kept as typed. It checks the format only, never whether the address exists.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { email } from "march/mask/presets";

export function Signup() {
  let $mail = "";
  return (
    <Field label="E-mail">
      <TextInput bind:value={$mail} mask={email()} />
    </Field>
  );
}
```

## Common mistakes

- Expecting the part before the `@` to be lower-cased: only the domain is; compare the local part as typed.
- Treating a valid format as a deliverable address; confirm with a message to it.
