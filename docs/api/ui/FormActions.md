`FormActions` is the button bar at the bottom of a form: an optional **Cancel** button, any extra buttons you add, and the
**Save** (submit) button, with the form's submit error shown above them as a red alert. `Form` already draws one for you;
use `FormActions` yourself when you lay out a form by hand and want the bar in a place of your choice, or in a dialog footer.

## When to use

- A hand-built layout with `useForm` where you place the fields yourself: add `<FormActions form={form} />` where the bar belongs.
- A normal `Form`: do not add another; configure the built-in bar with `submitLabel`, `cancel`, `requireDirty`, `extraActions`.
- Hiding the built-in bar to supply your own: `<Form actions={false}>…<FormActions /></Form>`.

## Props

- `form`: the form controller. Default: the surrounding `Form` (found through context), so inside a `Form` you can omit it.
- `cancel`: `true` shows a Cancel button that resets the form; a function `(form) => …` runs your code instead (close a
  dialog, navigate away). Leave it out for no Cancel button.
- `cancelLabel`: text of Cancel (default "Cancel").
- `submitLabel`: text of the submit button (default "Save"); `busyLabel`: text while submitting (default "Saving…").
- `requireDirty`: Save stays disabled until some field differs from its starting value.
- `extra`: buttons placed before Cancel / Save (a "Delete" button, "Save as draft").
- `class`: extra classes on the bar.

## How it works

The Save button is a real `type="submit"` button, so Enter inside the form and a click go through the form's own
`onSubmit`. It reads `form.submitting()`: while a submit runs it is busy (spinner) and the Cancel button is disabled, so
people cannot double-send. Above the buttons, `form.submitError()` is shown in an alert when `onSubmit` fails with a
message that is not tied to a field. All text props accept strings, nodes or accessors, so they can follow the language.

## Example

```tsx
import { FormActions, Field, Button, useForm } from "march/ui";

export function Contact() {
  const form = useForm({ email: { type: "email", required: true }, note: "textarea" }, {}, {
    onSubmit: (v) => api.send(v),
  });
  return (
    <form onSubmit={(e) => { e.preventDefault(); form.submit(); }} novalidate>
      <Field form={form} name="email" />
      <Field form={form} name="note" />
      <FormActions
        form={form}
        cancel
        cancelLabel="Clear"
        submitLabel="Send"
        busyLabel="Sending…"
        requireDirty
        extra={<Button on:click={() => api.saveDraft(form.values)}>Save draft</Button>}
      />
    </form>
  );
}
```

## Common mistakes

- Using `FormActions` outside a `Form` without passing `form`: there is no surrounding form to find, and it fails.
- Hand-built `<form>` without `onSubmit` calling `form.submit()`: the submit button then reloads the page.
- Expecting `cancel` to close a dialog by itself: `true` only resets the form; pass a function to close.
