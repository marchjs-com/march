`Form` turns a **schema** (a description of your fields) into a working form: it draws every field with its label, help and
error message, validates, shows a Save / Cancel bar, and when the person submits it calls your `onSubmit` with the
cleaned-up values. You describe *what* the data is, and `Form` handles the typing, validation timing, error display,
busy state and focus on the first error.

## When to use

- A create or settings form where the fields follow a schema: **Form**.
- A saved record that must be loaded, edited and saved with a reason prompt: use `EditForm`, which is built on Form.
- A multi-step flow: `Wizard`.
- Full control over the controller (to read `form.values`, call `form.set()`): create it with `useForm(schema, initial, opts)`
  and pass it as `form={...}`, or read it inside with `useFormContext()`.
- One-off inputs with no schema (a search box): no form needed.

## Props

- `schema`: a `schema()` or a plain spec such as `{ email: { type: "email", required: true }, age: "int" }`.
- `initial`: starting values (an object or a function returning one) laid over the schema's defaults.
- `onSubmit(values, form)`: called with the coerced values (numbers as numbers, dates as ISO strings) when the form is valid.
  Return a promise to show the busy state. Throw `{ fieldErrors: { email: "Already used" } }` to put server errors on
  fields; any other error is shown in the bar.
- `validateOn`: `"blur"` (default: when leaving a field), `"change"` (on every edit) or `"submit"`. `onChange(name, value, values)`
  fires on every field change.
- `form`: an existing controller from `useForm`; then `schema`, `initial` and `onSubmit` are ignored.
- `layout`: `"stack"` (default, one column) or `"grid"`; `cols`: grid columns (default 2).
- `sections`: titled groups `[{ title, description, fields, cols }]` drawn as fieldsets.
- `children`: your own body instead of the auto-rendered fields; use `<Field name="…" />` inside.
- `submitLabel` (default "Save"), `cancel` (`true` = reset the form, or a function; shows a Cancel button), `cancelLabel`,
  `extraActions` (buttons before Cancel / Save), `requireDirty` (Save stays disabled until something changed), `actions`
  (`false` hides the bar).
- `readonly`: all fields read-only and the bar hidden. `confirmLeave`: warn before leaving the page with unsaved changes.
- `onReady(form)`: called once with the controller. `class`: extra classes.

## How it works

`Form` creates (or takes) a form controller, shares it with everything inside through `FormContext`, and renders a
`<form novalidate>` so March's validation messages replace the browser's. Submit validates every field, focuses the first
invalid one, coerces values with the schema and then calls `onSubmit`. While your promise runs, the Save button shows a
spinner and the form is `aria-busy`. Fields that depend on others (`when` / `hidden` in the schema) appear and disappear
reactively. Without a visible submit bar (`actions={false}` or `readonly`), pressing Enter in a text input still submits.

## Example

```tsx
import { Form } from "march/ui";

const fields = {
  name: { type: "text", label: "Name", required: true },
  email: { type: "email", label: "Email", required: true },
  age: { type: "int", label: "Age", help: "Optional" },
};

export const Signup = () => (
  <Form
    schema={fields}
    initial={{ name: "" }}
    layout="grid"
    submitLabel="Create account"
    onSubmit={async (values) => {
      const res = await api.signup(values);       // values.age is a number
      if (res.emailTaken) throw { fieldErrors: { email: "Already registered" } };
    }}
  />
);
```

## Common mistakes

- Passing both `form` and `schema` / `onSubmit`: with `form`, those props are ignored; put `onSubmit` in `useForm`'s options.
- Reading `values` from the DOM: use the `onSubmit` argument, which is validated and coerced.
- Using `readonly` expecting a disabled look only: it also removes the action bar.
