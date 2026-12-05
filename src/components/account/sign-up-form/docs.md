# SignUpForm

The create-an-account screen: name, e-mail and a new password with a strength meter and a checklist of rules that tick
while you type (at least 8 characters, a letter, a number, a symbol, or your own rules), an optional confirm field, the
terms consent with its links and "Continue with …" providers. UI only: `onSubmit(values)` is your hook and returns a
promise; every rule and the consent are checked before it is called, the button is busy while it runs and a
rejection's message is shown in an Alert.

```tsx
import { SignUpForm } from "march/account";

<SignUpForm
  onSubmit={(v) => auth.signUp(v)}            // { name, email, password, consent } → Promise
  onSuccess={() => navigate("/verify")}
  termsHref="/terms" onPrivacy={() => openPrivacy()}
  providers={[{ id: "google", label: "Google", icon: "simple-icons:google" }]} onProvider={(id) => auth.oauth(id)}
  signInHref="/sign-in" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `onSubmit` | `(values) => Promise` | | `{ name, email, password, consent }` |
| `onSuccess` | `(values) => void` | | after `onSubmit` fulfilled |
| `name`, `email` | `string` | | starting values (an invitation) |
| `minLength` | `number` | `8` | the length rule |
| `rules` | `{ id, label, test }[]` | length, letter, number, symbol | own rules (`passwordRules(min)` gives the defaults) |
| `strength` | `(password) => 0–4` | from the rules and the length | own score for the meter |
| `confirm` | `boolean` | `false` | a second password field that must match |
| `providers`, `onProvider` | | | as in SignInForm |
| `termsHref` / `onTerms`, `privacyHref` / `onPrivacy` | | | the consent's links; the consent shows when one of them (or `labels.consent`) is given |
| `onSignIn` / `signInHref` | | | the footer's "Sign in" |
| `parts` | `boolean` · list | `true` | `"name"`, `"providers"`, `"meter"`, `"rules"`, `"consent"`, `"signIn"` |
| `disabled` | `boolean` | | |
| `labels` | object | translated | texts, messages, the five `levels`, `consent(terms, privacy)` |
| `logo`, `title`, `subtitle`, `footer`, `headingLevel`, `plain`, `motion`, `class` | | | the card (as in SignInForm) |

## Accessibility

Each field has a label and the right `autocomplete` (`name`, `email`, `new-password`), so browsers suggest a strong
password. The meter is a Progress named "Password strength"; the word beside it is decoration. The rules are a list
named "Password rules": each item says its rule, and its CheckMark says "Met" / "Not met yet" to screen readers. The
consent is a real checkbox whose label holds the links (links inside a label do not toggle it). Errors are under their
fields; the first wrong one is focused.

## Composed of

Card, Alert, Divider and Button (the shared shell), TextInput, EmailInput, PasswordInput, Checkbox, Progress, CheckMark.
