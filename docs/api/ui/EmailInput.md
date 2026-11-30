`EmailInput` is a `TextInput` preset for e-mail addresses. It renders the same single-line `<input>` with the same
value model, Field wiring, prefix / suffix and error line, and fixes the four details that are easy to forget on an
e-mail field: `type="email"`, the e-mail keyboard on phones (`inputmode="email"`, with the `@` key), the browser's
autofill for the user's address (`autocomplete="email"`) and trimming, so a space typed or pasted at either end never
reaches your value.

## When to use

- A field that holds one e-mail address (sign-up, invite, contact form): **EmailInput**.
- A list of addresses (several recipients): **ListEditor** or a **MultiSelect** with `allowCustom`, which store an
  array; EmailInput holds a single string.
- An address picked from known people: **Combobox** with `search`.
- Anything that is not an address: a plain **TextInput**.

## How it works

`EmailInput(props)` calls `TextInput` with a props view where four props are fixed: `type` is always `"email"`,
`inputmode` is always `"email"`, `autocomplete` is yours or `"email"`, and `transform` is always `(v) => v.trim()`.
Every other prop goes through unchanged and stays live (including `bind:value`). So everything on the TextInput page
applies: the value is written on every keystroke (trimmed), `onChange(text)` is called, the input is updated from
outside without moving the caret, and inside a `<Field>` the id, label and error come from the field.

It does not validate the address. `type="email"` lets the browser flag an invalid address in a native form check, but
the value is written as typed. Check the address in your form schema (`{ type: "email" }` in march/schema) or set
`error` yourself.

## Props

All the props of **TextInput**, with these differences:

- `type`, `inputmode` — fixed to `"email"`; values you pass are ignored.
- `autocomplete` — default `"email"`. Give `"off"` for a field that is not the user's own address (an invite form), or
  `"username"` on a login form whose user name is the e-mail.
- `transform` — fixed to trimming; your own `transform` is replaced.
- `value` / `bind:value` (`string`, default `""`), `placeholder`, `prefix` / `suffix`, `error`, `errorSpace`,
  `maxLength`, `readonly`, `disabled`, `required`, `invalid`, `aria-label`, `class`, `ref`, `onKeyDown`, `onPaste`,
  `onFocus`, `onBlur` — as on TextInput.
- `mask` — accepted, but a mask replaces the trimming (TextInput skips `transform` with a mask); the `email()` preset
  of `march/mask/presets` exists for that case.

## Events

`onChange(text)` with the trimmed text on every change, plus `onKeyDown`, `onPaste`, `onFocus`, `onBlur`.

## Example

```tsx
import { EmailInput, Field, Button } from "march/ui";
import { Icon, mail } from "march/icons";

function InviteForm(props: { invite: (email: string) => Promise<void> }) {
  let $email = "";
  let $sent = false;
  // a very small check; real validation belongs in the form schema
  const $error = $email && !$email.includes("@") ? "Enter an e-mail address" : null;
  return <div>
    <Field label="Colleague's e-mail" error={$error}>
      {/* not the user's own address: switch the browser's autofill off */}
      <EmailInput bind:value={$email} autocomplete="off" placeholder="name@company.com" prefix={<Icon of={mail} />} />
    </Field>
    <Button variant="primary" disabled={!$email || !!$error}
      on:click={async () => { await props.invite($email); $sent = true; }}>Send invite</Button>
  </div>;
}
```

## Accessibility and keyboard

The same as TextInput: a native `<input type="email">` named by its Field's `<label for>` or `aria-label`, errors tied
with `aria-invalid` and `aria-describedby`. Phones show the e-mail keyboard; password managers recognise the field from
`autocomplete="email"`.

## Common mistakes

- Expecting EmailInput to reject a wrong address: it only trims; validate in the schema or pass `error`.
- Passing `transform={(v) => v.toLowerCase()}`: it is replaced by trimming; lower-case the value where you save it.
- Leaving `autocomplete="email"` on a field for someone else's address: the browser offers the user's own address.
- Using it for several addresses separated by commas: store a list with ListEditor or MultiSelect instead.
