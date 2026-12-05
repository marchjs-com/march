# VerifyEmail

"Enter the 6-digit code we sent to ada@example.com": CodeInput boxes (typing advances, paste fills them all) that
submit themselves when full, a Verify button, resend with a cooldown and "Change e-mail". UI only: your
`onVerify(code)` hook checks the code. When it rejects, the boxes shake, empty and take the focus again and the
message shows in an Alert; when it fulfils, a CheckMark pops ("E-mail verified") and `onVerified` follows.

```tsx
import { VerifyEmail } from "march/account";

<VerifyEmail email={user.email} onVerify={(code) => auth.verify(code)} onResend={() => auth.resendCode()}
  onChangeEmail={() => go("/account/email")} onVerified={() => navigate("/")} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `email` | `string` | | shown in the text |
| `onVerify` | `(code) => Promise` | | reject when the code is wrong |
| `onVerified` | `() => void` | | `successDelay` ms after the success mark |
| `onResend` | `() => Promise` | | the resend button (none without it) |
| `length` | `number` | `6` | boxes |
| `pattern` | `numeric` · `alpha` · `alphanumeric` | `numeric` | |
| `autoSubmit` | `boolean` | `true` | submit when every box is full |
| `cooldown`, `startCooldown`, `now` | | `30`, `true`, `Date.now` | the resend countdown and its clock |
| `onChangeEmail` / `changeEmailHref` | | | "Change e-mail" |
| `successDelay` | `number` (ms) | `1200` | |
| `disabled` | `boolean` | | |
| `labels` | object | translated | every text; `prompt(email, length)`, `resendIn(seconds)` |
| `logo`, `title`, `subtitle`, `footer`, `headingLevel`, `plain`, `motion`, `class` | | | the card; `motion` also drives the shake and the success pop |

## Accessibility

The boxes are a group named "Verification code"; each box says "Character 2 of 6" and the first one offers the
browser's one-time-code autofill. A wrong code is said by the Alert (`role="alert"`), not only by the shake, and the
focus returns to the first box. The success state is a status region. Under reduced motion nothing shakes or pops.

## Composed of

Card, Alert and Button (the shared shell), CodeInput, CheckMark.
