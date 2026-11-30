`otp()` is a mask for the one-time code a user receives by SMS, e-mail or an authenticator app: a fixed number of
characters, six digits by default. It tells the phone to offer the code from the incoming message.

## When to use

- A verification, login or reset code typed into one field: **otp**.
- A code split over separate boxes: the `CodeInput` component; this mask is for one field.
- A card security code: **cardCvc**. A licence key with dashes: **licenseKey**.

## How it works

`length` (default 6) is the number of slots. All of them take a digit, or with `letters: true` a letter or a digit;
letters are not changed to capitals. The keyboard is numeric, or the text keyboard with `letters`. The autofill hint is
`one-time-code`, so a phone can fill the code from a received SMS or let the user tap it above the keyboard. The hint
text is zeros of the right length. Pasted text is cleaned of everything that does not fit (spaces, a dash), so
`123 456` gives `123456`. The field is complete when all slots are full, which is the moment to submit.

The raw value is the code itself; there is no separator and no check, because only the server knows the right code.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { otp } from "march/mask/presets";

export function Verify({ send }: { send: (code: string) => void }) {
  let $code = "";
  return (
    <Field label="Code from SMS">
      <TextInput bind:value={$code} mask={otp({ length: 6 })} onComplete={(s) => send(s.raw)} />
    </Field>
  );
}
```

## Common mistakes

- Submitting from a button only: use `onComplete` so a six-digit code goes out as soon as it is filled.
- Using `letters: true` and expecting capitals: letters stay as typed, so compare without regard to case on the server.
