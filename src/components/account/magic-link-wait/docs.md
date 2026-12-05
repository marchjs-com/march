# MagicLinkWait

The waiting screen of a password-less sign-in: "We sent a sign-in link to ada@example.com", a drawn envelope that
floats, "open your mail app" buttons from data, resend with a cooldown and "Use a password instead". Give it a
`check()` hook and it asks every few seconds whether the link was opened (in another tab or on the phone); when the
answer is yes it turns into a success state and calls `onConfirmed`. UI only: it polls nothing without your hook.

```tsx
import { MagicLinkWait } from "march/account";

<MagicLinkWait email={email} onResend={() => auth.sendLink(email)} passwordHref="/sign-in"
  apps={[{ id: "web", label: "Open webmail", href: "https://mail.example.com" }]}
  check={() => auth.linkOpened()} checkEvery={4} onConfirmed={() => navigate("/")} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `email` | `string` | | shown in the text |
| `apps` | `{ id, label, href, icon }[]` | `[]` | mail app buttons (an `href` opens in a new tab) |
| `onOpenApp` | `(id) => void` | | for apps without `href` |
| `onResend`, `cooldown`, `startCooldown`, `now` | | none, `30`, `true`, `Date.now` | resend and its countdown |
| `onUsePassword` / `passwordHref` | | | "Use a password instead" |
| `check` | `() => boolean` or a promise of it | | polled one at a time; a rejection counts as "not yet" |
| `checkEvery` | `number` (s) | `5` | |
| `confirmed` | `boolean` | | shows the success state from outside (a channel message) |
| `onConfirmed`, `successDelay` | | none, `1200` | called after the success mark |
| `illustration` | node · `false` | the envelope | |
| `labels` | object | translated | every text; `sentText(email)`, `resendIn(seconds)` |
| `logo`, `title`, `subtitle`, `footer`, `headingLevel`, `plain`, `motion`, `class` | | | the card; `motion` also floats the envelope |

## Accessibility

The envelope is decoration (`aria-hidden`). While `check()` runs, a status line with a spinner says the screen is
waiting; the success state is a status region too. Mail app links open in a new tab with `rel="noopener noreferrer"`.
With reduced motion or `motion={false}` the envelope stays still.

## Composed of

Card, Alert and Button (the shared shell), CheckMark, Spinner.
