# ForgotPasswordForm

"Forgot your password?" in two steps. First the e-mail and "Send reset link"; when your `onSubmit({ email })` hook
fulfils, the card becomes "Check your inbox" with the address, a resend button with a cooldown countdown ("Resend in
24 s"), "Use another e-mail" and the way back to sign in. UI only: the component sends nothing itself.

```tsx
import { ForgotPasswordForm } from "march/account";

<ForgotPasswordForm onSubmit={({ email }) => auth.sendReset(email)} email={typed} cooldown={45} backHref="/sign-in" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `onSubmit` | `({ email }) => Promise` | | sends the link; a rejection stays on the form with its message in an Alert |
| `onResend` | `({ email }) => Promise` | `onSubmit` | the resend button |
| `email` | `string` | | starting value |
| `cooldown` | `number` (s) | `30` | wait before resending |
| `now` | `() => number` or `Date` | `Date.now` | the clock; reading a signal drives the countdown (tests) |
| `onBack` / `backHref` | | | "Back to sign in" in the footer |
| `onStepChange` | `(step) => void` | | `"form"` / `"sent"` |
| `markIcon` | icon | envelope | the mark of the second step (`false` none) |
| `disabled` | `boolean` | | |
| `labels` | object | translated | every text; `sentText(email)`, `resendIn(seconds)` |
| `logo`, `title`, `subtitle`, `footer`, `headingLevel`, `plain`, `motion`, `class` | | | the card |

## Accessibility

The heading changes with the step and the new step rises in (still under reduced motion). The address is bold and
breaks anywhere when it is long. The resend button is disabled while it counts down; after a resend a polite status
line says "Sent again". "Use another e-mail" goes back to the form with the address kept.

## Composed of

Card, Alert and Button (the shared shell), EmailInput.
