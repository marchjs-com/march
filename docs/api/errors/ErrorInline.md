`ErrorInline` shows an error right where it happened: in a form, a card or a list, instead of a toast that floats away
or a page that replaces everything. You give it a `target` name; any error the collector shows "inline" for that target
appears in it, with a close button and, when the server returned them, the list of field errors.

## When to use

- Server-side validation of a form: show "Please check the highlighted fields." and the per-field messages above the
  submit button.
- A card or list that can fail on its own (a widget that could not load) without disturbing the rest of the page.
- Whole-app problems (session ended): the page display (`ErrorPage`). Short notices: a toast.

## How it works

The collector keeps one slot per target: `errors.inline(target)` is a signal of `AppError | null`. `ErrorInline` reads
that slot and renders nothing while it is empty. An error arrives in the slot when the rule that matched it says
`"inline"` **and** it has `error.context.target`:

- A built-in rule does this for `validation` errors that have a target (HTTP 400 / 422).
- You can route other errors with `errors.rule({ … }, "inline")`.
- Without a `target` in its context an "inline" error falls back to a toast.

When it has an error it renders a `div.m-error.m-error-inline` with `role="alert"`: the user-facing text
(`errors.message(error)`; for validation the server's own message when there is one), a **×** ghost button labelled
"Close" that clears the slot, and, if `error.context.fields` is an object, a list of `name: message` lines (the
`normalizeErrors()` middleware of `march/net` fills `fields` from common server response shapes such as
`{ errors: { email: "Taken" } }`). A new error replaces the old one in the slot; `errors.clear({ target })` empties it.

## Props

- `target` — string. The slot to display. Read once when the component is created, so it does not follow a changing
  value; create the component again (for example inside a keyed `<For>` or `<If>`) when the target must change.

## Example

```tsx
import { errors, ErrorInline } from "march/errors";
import { net, normalizeErrors } from "march/net";

net.use(normalizeErrors());           // puts server field errors into error.context.fields
errors.install();

function ProfileForm() {
  let $name = "";
  async function save(ev: SubmitEvent) {
    ev.preventDefault();
    errors.clear({ target: "profile" });
    try { await net.post("/api/profile", { name: $name }, { report: false }); }
    catch (e) { errors.capture(e, { context: { target: "profile" } }); }   // validation errors go inline
  }
  return <form on:submit={save}>
    <ErrorInline target="profile" />
    <input value={$name} on:input={(e) => { $name = (e.target as HTMLInputElement).value; }} />
    <button type="submit">Save</button>
  </form>;
}
```

## Accessibility

The container has `role="alert"`, so screen readers announce a new error when it appears. The close button is a real
button with an accessible name ("Close", translated).

## Common mistakes

- Capturing without `context.target`: the error becomes a toast, and the inline slot stays empty.
- Using two `ErrorInline` with the same `target`: both show the same error; use different names per area.
- Expecting non-validation errors (500, offline) to appear inline by default: add `errors.rule({ type: "server" }, "inline")`
  and give them a target.
