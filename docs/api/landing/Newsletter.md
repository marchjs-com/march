`Newsletter` is an email sign-up form for a landing page: a field and a button, with the states people expect around
them. While the address is being sent the button shows a spinner; if it fails the field shakes and the message is
announced; when it works the form folds away and a check mark with a thank-you line pops in. You supply one function that
saves the address; the validation, the states and the motion are handled.

## When to use

- A "stay in the loop" box at the end of a page or in a footer: **Newsletter**.
- A closing call to action with buttons, not a field: `CtaBand`.
- A longer form with several fields and a schema: the forms module (`march/forms`).

## How it works

`Newsletter` runs once and renders a `div.m-nl` with an optional heading (`title` and `lead`, drawn by `SectionHead`), the
form, and an optional `note`. The root class carries the state: `is-idle`, `is-pending`, `is-error`, `is-done`.

On submit (Enter in the field or the button):

1. The address is trimmed and checked against a simple pattern (`name@domain.tld`, no spaces). If it does not match, the
   field shows the "invalid" message and shakes; `onSubmit` is **not** called. This is a convenience check, not proof the
   address exists; validate again on the server.
2. Otherwise the state becomes `pending`: the button shows its spinner and is disabled.
3. `onSubmit(email)` is awaited. It may return a promise. **Throwing or rejecting** shows an error: the message of the
   thrown error, or the `labels.error` text ("Something went wrong. Please try again.") if it has none. The field shakes and the message appears in the field's own error
   line, whose space is reserved so nothing moves.
4. On success the form folds away and the thank-you line (`done`, default "Thanks! Check your inbox.") appears with a
   check mark (`doneIcon`: `true`, `false`, or your own node), announced politely as a status. The form does not come back.

`layout="inline"` (default) puts the field and the button on one row; `"stacked"` puts them one under the other.
`motion={false}` makes states change without the shake and fold; reduced motion also removes movement.

## Props

- `onSubmit` (required) — `(email: string) => unknown | Promise<unknown>`.
- `title`, `lead`, `note` — heading, text under it, small print under the form.
- `placeholder` (default "you@example.com"), `button` (default "Subscribe"), `done`.
- `layout` — `"inline"` (default) or `"stacked"`.
- `labels` — `email` (accessible name of the field, default "Email address"), `invalid`, `error`; the defaults are
  translated.
- `doneIcon`, `motion`, `class`.

## Example

```tsx
import { Newsletter } from "march/landing";

async function subscribe(email: string): Promise<void> {
  const res = await fetch("/api/subscribe", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email }),
  });
  // throwing shows the message under the field
  if (res.status === 409) throw new Error("You are already on the list.");
  if (!res.ok) throw new Error("The server said no. Please try again.");
}

function Footer() {
  return <Newsletter
    layout="stacked"
    title="Stay in the loop"
    lead="One short email a month. No spam."
    button="Join"
    note="You can unsubscribe at any time."
    onSubmit={subscribe}
  />;
}
```

## Accessibility and keyboard

The field is an `email` input with an accessible name, `autocomplete="email"` and the e-mail keyboard on phones. It
is `required`, but the form turns off the browser's own bubbles (`novalidate`) so the error appears in the page's style
and is read from the field's error line. The success line has `role="status"`. The form is labelled by the title when
there is one.

## Common mistakes

- Swallowing errors in `onSubmit`: if you catch and return, the form believes it worked and shows the thank-you. Rethrow.
- Trusting the front-end check: validate and de-duplicate on the server.
- Expecting the form to come back after success: it does not; remount the component for a second sign-up.
- Putting the privacy text in `title`: use `note`.
