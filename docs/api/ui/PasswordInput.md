`PasswordInput` is the field for a password or any other secret the person types (a PIN, an API key). It renders a
native `<input type="password">` with a small eye button at its end: pressing it shows the typed characters so the
person can check them, pressing again hides them. It also sets the details password managers and browsers rely on:
`autocomplete="current-password"` by default, and spell check off so the secret is never sent to a spelling service.

## When to use

- Signing in, signing up, changing a password, confirming one: **PasswordInput**.
- A one-time code of fixed length (6 digits from an SMS or an authenticator app): **CodeInput**.
- A secret you show once and the person copies (an API key you just created): a read-only text with a copy button,
  not an input.
- Any other single-line text: **TextInput**.

## How it works

The component runs once and returns a `span.m-affix.m-password` holding the input and the toggle button.

- The value model is the same as every March control: `bind:value`, a signal as `value`, `value` + `onChange`, or an
  uncontrolled starting value. Each keystroke writes the text; outside changes update the input without moving the
  caret.
- A local signal holds "shown". The input's `type` follows it (`"text"` while shown, `"password"` while hidden) and the
  button's icon, name and pressed state follow it too. `onToggle(shown)` is called on every flip.
- The toggle is an eye `IconButton` by default (narrow and the same in every language). `toggle="text"` turns it into a
  ghost `Button` with the words "Show" / "Hide"; a function `(shown) => node` draws your own content; `false` removes
  the button. Giving `labels.show` / `labels.hide` without `toggle` also switches to the text button.
- Inside a `<Field>` the input takes the field's id, label, hint and error like other controls. `disabled` disables
  both the input and the toggle.

## Props

- `value` / `bind:value` — `string`, default `""`; `onChange(text)` on every keystroke.
- `autocomplete` — default `"current-password"`. Use `"new-password"` on sign-up and change-password forms so password
  managers offer to generate and save a new one; `"off"` for secrets that are not the account password.
- `toggle` — `"icon"` / `true` (default eye), `"text"`, `(shown) => node`, or `false`.
- `labels` — `{ show, hide, showPassword, hidePassword }`: the text button's words ("Show" / "Hide") and the button's
  accessible name and tooltip ("Show password" / "Hide password").
- `onToggle` — `(shown) => void`.
- `placeholder`, `maxLength`, `minLength`, `autofocus`, `readonly` — passed to the input.
- Common control props: `id`, `name`, `disabled`, `required`, `invalid`, `describedby`, `aria-label`, `onFocus`,
  `onBlur`, `class` (on the wrapper).

## Events

`onChange(text)` on every keystroke and `onToggle(shown)` when the person shows or hides the password; `onFocus` and
`onBlur` from the input.

## Example

```tsx
import { PasswordInput, Field, Button } from "march/ui";

function SignUpPassword(props: { submit: (pw: string) => void }) {
  let $pw = "";
  let $again = "";
  const $short = $pw.length > 0 && $pw.length < 10;
  const $mismatch = $again.length > 0 && $again !== $pw;
  return <form on:submit|prevent={() => props.submit($pw)}>
    <Field label="New password" help="At least 10 characters" error={$short ? "Too short" : null}>
      {/* new-password: the password manager offers to generate one */}
      <PasswordInput bind:value={$pw} autocomplete="new-password" minLength={10} />
    </Field>
    <Field label="Repeat password" error={$mismatch ? "The passwords differ" : null}>
      <PasswordInput bind:value={$again} autocomplete="new-password" toggle={false} />
    </Field>
    <Button type="submit" variant="primary" disabled={$short || $mismatch || !$pw}>Create account</Button>
  </form>;
}
```

## Accessibility and keyboard

The input is a native password field, labelled by its Field. The toggle is a real button reachable with Tab, with
`aria-pressed` and a name that says what pressing it will do ("Show password", then "Hide password"); Enter or Space
flips it. Spell check is off.

## Common mistakes

- Keeping `"current-password"` on a sign-up form: password managers then offer the old password instead of a new one.
- Removing the toggle everywhere (`toggle={false}`): people make more typing mistakes; keep it on at least the first
  field.
- Logging or storing the bound signal in plain text for "remember me": keep the password only as long as the request
  needs it.
- Using `maxLength` to enforce a policy: it silently cuts pasted passwords; check the length and show an error instead.
