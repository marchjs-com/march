`useFormContext()` gives a component the form it is inside, without passing the form down through props. Inside a
`<Form>` (or a `Wizard` / `EditForm`), any descendant can call it and get the same controller that `useForm` made, so a
custom "Save" bar, a field-level helper or a summary panel can read errors and values or call `submit()`.

## When to use

- A component deep inside `<Form>` children needs the form: a custom submit bar, a "3 errors" badge, a field that depends
  on another field's value: **useFormContext()**.
- You created the form yourself with `useForm` in the same component: you already have the controller; use it.
- Only drawing a field: `<Field name="email" />` finds the form on its own.
- A component that should work with or without a form: check for `null` (see below).

## How it works

`<Form>` creates (or receives, through its `form` prop) a controller and **provides** it to its subtree with the context
system. `useFormContext()` looks up the nearest provider and returns that `FormController<V>`, or **`null`** when the
component is not inside a form. The lookup happens when the component runs, so call it in the component body (the
owner), not later in an event handler.

It returns the controller itself, not a copy: `form.values`, `form.errors` and `form.touched` are the live reactive stores
and `dirty()`, `valid()`, `submitting()` are accessors, so reading them in JSX or an effect updates when they change. The
generic parameter types the values: `useFormContext<{ email: string }>()`.

Nested forms resolve to the innermost one.

## Returns

`FormController<V> | null`.

## Example

```tsx
import { Form, Field, Button, useFormContext } from "march/ui";

// lives inside <Form>: no props needed to reach the form
function SaveBar() {
  const form = useFormContext<{ email: string; name: string }>();
  if (!form) return null; // used outside a form: draw nothing
  return <div class="save-bar">
    <span>{() => (form.dirty() ? "Unsaved changes" : "All saved")}</span>
    <Button on:click={() => form.reset()} disabled={() => !form.dirty()}>Discard</Button>
    <Button type="submit" variant="primary" loading={() => form.submitting()} disabled={() => !form.valid()}>Save</Button>
  </div>;
}

export function Settings() {
  return <Form schema={{ name: "text", email: "email" }} actions={false} onSubmit={(v) => console.log(v)}>
    <Field name="name" />
    <Field name="email" />
    <SaveBar />
  </Form>;
}
```

## Common mistakes

- Calling it outside any form and using the result: it is `null`; guard it or the next line throws.
- Calling it inside an event handler or a timer: there is no owner then, so it returns `null`; call it once in the body.
- Expecting to reach a form created by a sibling or parent through `useForm`: only `<Form>` (and Wizard / EditForm)
  provide it; your own `useForm` is not in the context unless you pass it as `<Form form={form}>`.
- Copying values out (`const v = form.values.email`) at the top: read them where they are used so they stay live.
