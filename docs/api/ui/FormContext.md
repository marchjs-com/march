`FormContext` is the key under which a form hands itself to everything inside it. When `<Form>` (from `useForm`), a
`<Wizard>` or an edit form is on the page, it provides its controller (the object that holds the values, errors and
schema) under this key. A `<Field name="email">` placed anywhere inside finds the controller through it, which is why you
do not pass the form to every field.

## When to use

- In app code: almost never. To reach the surrounding form from your own component use `useFormContext()` (from
  `march/ui`), which reads this context and is typed.
- Writing a component that must behave like a form (a custom stepper that wraps fields): `provide(FormContext, form)`
  so the fields inside it work.
- Using fields normally: put `<Field name="…">` inside `<Form>`; nothing else is needed.

## How it works

It is a context key: an object `{ id: Symbol("m.form"), defaultValue: null }`. March contexts are read with
`useContext(key)` and set with `provide(key, value)` inside a component; the value is visible to everything that is
rendered inside that component and goes away when it is removed. The default is `null`, so outside any form
`useContext(FormContext)` gives `null` and a `Field` without a `form` prop and without a surrounding form simply works
as a standalone labelled control.

Who provides it:

- `<Form>` of `useForm()`
- `<Wizard>` (all its steps share one form)
- the edit form

`Field` looks at its own `form` prop first and falls back to this context.

## Returns / value

A plain object `{ id: symbol, defaultValue: FormController | null }`, not a function. Pass it to `useContext` and
`provide`.

## Example

```tsx
import { FormContext, useForm } from "march/ui";
import { provide, useContext } from "march";

function EmailBlock() {
  // reads the nearest form; null when used outside one
  const form = useContext(FormContext);
  return <p>{form ? "Part of a form" : "Standalone"}</p>;
}

// a custom wrapper that makes its children belong to a form
function FormScope(props: { form: ReturnType<typeof useForm>; children?: unknown }) {
  provide(FormContext, props.form);
  return <div>{props.children}</div>;
}
```

## Common mistakes

- Calling `provide` outside a component body (in an event handler): there is no scope to attach it to.
- Expecting a nested form to merge with the outer one: the nearest provider wins; the inner fields see only the inner form.
- Reading it in module scope: contexts exist only while a component renders inside the provider.
