`useForm` creates the **state and behaviour of one form**: the values, the error message of each field, which fields were
touched, whether anything changed, whether the form is valid, and a `submit()` that validates, shows errors and calls
your handler. You give it a schema (the list of fields and their rules) and it returns a controller you can render with
`<Form>`, `renderFields`, `form.field("name")` or your own markup.

## When to use

- You need the form's state outside the form: disable a "Save" button until `dirty()`, show a banner on `submitError()`,
  fill values from a server response, read `values` while typing: **useForm**.
- You just want a form on screen with the standard buttons: `<Form schema={…} onSubmit={…} />`, which calls `useForm`
  inside.
- A load → edit → save screen with a reason prompt and toast: `EditForm`.
- A single input with no validation or submit: no form needed; bind the input to a signal.

## How it works

`useForm(schema, initial?, opts?)` runs once. `schema` is a `schema()` object or a plain spec such as
`{ email: "email", age: { type: "int", min: 18 } }` (a string is a field type). `initial` (an object or a function)
overrides the schema defaults; its value is the baseline for `dirty`.

The controller's pieces are reactive: `values`, `errors` and `touched` are stores (read `form.values.email` in JSX and
only that text updates); `dirty()`, `valid()`, `submitting()`, `submitError()` and `submitCount()` are accessors.

- **Validation** follows `validateOn`: `"blur"` (default) validates a field when it loses focus, `"change"` on every
  edit, `"submit"` only at submit. Whatever the mode, after the first submit attempt, and for a field that already shows
  an error, edits validate immediately, so an error disappears as soon as it is fixed.
- **`submit(e?)`** prevents the default of the event, ignores a second call while one is running, validates everything,
  marks all fields touched, focuses and scrolls to the first invalid field (and calls `onInvalid(errors)`), and
  otherwise calls `onSubmit(values, form)` with the **coerced** values of the **active** fields (numbers are numbers;
  fields hidden by `when` are left out). It resolves to the handler's result, `true` when it returned nothing, or
  `false` when blocked or failed. While it runs, `submitting()` is true; after success the submitted values become the new
  baseline, so `dirty()` is false again.
- **Server errors**: throw `{ fieldErrors: { email: "Already taken" } }` from `onSubmit`; known fields get their message
  and focus, others go to `submitError()`. Any other thrown error becomes `submitError()` text. Throwing `CANCELLED`
  ends quietly.
- `reset(v?)` restores the baseline or starts over from `v`; `set`, `get`, `blur`, `validate(name?)`, `setErrors`,
  `clearErrors`, `focus(name)` do what they say; `register(name)` returns props for a plain `<input>`.

## Parameters

- `schema` — a schema or a spec.
- `initial` — values, or a function returning them; `null` / omitted for defaults only.
- `opts` — `onSubmit(values, form)`, `validateOn`, `onChange(name, value, values)` and `onInvalid(errors)`.

## Returns

A `FormController<V>` (see its members above).

## Example

```tsx
import { useForm, renderFields, Button, Alert } from "march/ui";

export function ProfileEditor(props: { user: { name: string; email: string }; save(v: { name: string; email: string }): Promise<void> }) {
  const form = useForm(
    { name: { type: "text", required: true }, email: { type: "email", required: true } },
    props.user,
    { validateOn: "blur", onSubmit: (values) => props.save(values as { name: string; email: string }) },
  );

  return <form on:submit={(e: Event) => form.submit(e)} novalidate>
    {renderFields(form)}
    {() => form.submitError() && <Alert tone="danger">{form.submitError()}</Alert>}
    <Button type="submit" variant="primary" loading={() => form.submitting()} disabled={() => !form.dirty()}>
      Save changes
    </Button>
    <Button on:click={() => form.reset()}>Discard</Button>
  </form>;
}
```

## Common mistakes

- Calling `useForm` inside an effect or a branch that re-runs: it makes a new form each time; call it once in the
  component body.
- Destructuring `values` (`const { email } = form.values`): it freezes the value; read `form.values.email` where it is
  used.
- Putting `type="submit"` on a button and also calling `form.submit()` in its click handler: the form submits twice.
- Expecting `validateOn: "submit"` to validate never before submit: errors still update live after the first attempt.
