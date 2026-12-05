# SignInForm

The sign-in screen: e-mail and password, remember me, "Forgot password?", a Caps Lock warning, "Continue with …"
provider buttons from data, "E-mail me a link instead" and the sign-up link. It is UI only: every action is a hook
of yours that returns a promise. While `onSubmit` runs the button is busy and the form is locked; when it rejects, the
rejection's message is shown in an Alert and a field gets the focus (the password, or the e-mail when the rejection
says `{ field: "email" }`); when it fulfils, `onSuccess` is called. The form never stores, logs or sends a password.

```tsx
import { SignInForm } from "march/account";

<SignInForm
  onSubmit={(v) => auth.signIn(v)}            // { email, password, remember } → Promise
  onSuccess={() => navigate("/")}
  providers={[{ id: "github", label: "GitHub", icon: "simple-icons:github" }]}
  onProvider={(id) => auth.oauth(id)}
  onMagicLink={(email) => auth.sendLink(email)}
  forgotHref="/forgot" signUpHref="/join" logo={<Logo />} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `onSubmit` | `(values) => Promise` | | `{ email, password, remember }`; reject with an Error to show its message (`field: "email"` focuses the e-mail) |
| `onSuccess` | `(values) => void` | | after `onSubmit` fulfilled |
| `email`, `remember` | `string`, `boolean` | `""`, `false` | starting values |
| `providers` | `{ id, label, icon, href, disabled }[]` | `[]` | "Continue with …" buttons, then an "or" line |
| `onProvider` | `(id) => Promise` | | a provider's button is busy while it runs |
| `onForgot` / `forgotHref` | `(email) => void` / `string` | | "Forgot password?" as a hook (gets the typed e-mail) or a link |
| `onMagicLink` | `(email) => Promise` | | "E-mail me a link instead" (shown only with it) |
| `onSignUp` / `signUpHref` | | | the footer's "Create an account" |
| `parts` | `boolean` · list | `true` | `"remember"`, `"forgot"`, `"providers"`, `"magic"`, `"signUp"`, `"capsLock"` |
| `capsIcon`, `magicIcon` | icon | ↑, envelope | own icons (`false`: no icon on the magic-link button) |
| `disabled` | `boolean` | | locks the form |
| `labels` | object | translated | every text and every validation message |
| `logo`, `title`, `subtitle`, `footer` | | | the card's parts (`false` removes subtitle / footer) |
| `headingLevel` | `1` · `2` · `3` | `1` | |
| `plain` | `boolean` | | no card frame (inside your own dialog) |
| `motion` | `subtle` · `none` · `false` · `(el, moment) => playback` | `subtle` | |
| `class` | | | |

## Accessibility

The card is a `section` named by its heading. Every field has a visible `<label>` (Field) and the right `autocomplete`
(`username`, `current-password`) so password managers fill it. Validation messages sit under their fields and are
linked with `aria-describedby`; the hook's error is an Alert (`role="alert"`, read at once) and the field it is about is
focused, selected and marked `aria-invalid`. The Caps Lock warning is a polite status line under the password. Enter
submits; the busy submit button carries `aria-busy`. The password's show / hide button is PasswordInput's.

## Composed of

Card, Alert, Divider and Button (the shared shell, `../auth-shell.ts`), EmailInput, PasswordInput, Checkbox.
