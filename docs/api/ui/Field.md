`Field` is one row of a form: a **label**, the **control** (the input), an optional **help** line and an **error** line,
all connected for you. It generates matching ids, links the label to the input (`for`), connects help and error text with
`aria-describedby`, marks required fields with an asterisk, and sets the invalid state. You can use it in two ways: around
your own input (`<Field label="Name"><TextInput /></Field>`), or bound to a schema field by `name` so it picks the right input,
label, help and error from the form.

## When to use

- Any input that should have a visible label and an error message: wrap it in **Field**.
- A whole form generated from a schema: use `Form`, which renders a Field for every schema field.
- One schema field in a custom layout inside a `Form`: `<Field name="email" />`.
- A control that already draws its own label (a Checkbox with text): it needs no Field.

## Props

- `name`: a schema field of the enclosing form (or of `form`). With it, Field renders that field's input and reads its
  label, help, required flag and error from the form. Unknown names throw an error naming the field. Without `name`, the
  children are wrapped.
- `form`: the form controller. Default: the surrounding `Form` / `EditForm`.
- `id`: the control's id (default: from the form, or generated).
- `label`, `help`: text or nodes. Defaults come from the schema field.
- `error`: an error message; default is the form's error for this field. An empty value shows nothing.
- `required`: adds " *" to the label (decorative, hidden from screen readers). For a control you wrap yourself, also set
  `required` on the control; a schema-bound control takes it from the schema.
- `inline`: puts the label beside the control. `compact`: tighter spacing.
- `group`: draws the label as a group heading (a `div`) instead of `<label for>`, for radio and checkbox groups.
- `disabled`, `readonly`: applied to the control Field builds from a schema field (set them on a control you wrap yourself).
- `controlProps`: extra props for the control that Field builds from a schema field.
- `class`: extra classes. `children`: the control to wrap when there is no `name`.

## How it works

Field runs once and provides a **field context** (`FieldContext`: the id, label id, invalid state, `aria-describedby`) to its
children. The built-in inputs read it automatically, so a `TextInput` inside a Field gets the right `id`, `aria-invalid` and
`aria-describedby` without you passing anything. The error line is a live region (`aria-live="polite"`) so screen readers
announce a new message; it is hidden when empty. If the schema field has a `span`, it takes that many grid columns.

## Example

```tsx
import { Field, TextInput, Form } from "march/ui";

let $name = "";

// Around your own control
export const Standalone = () => (
  <Field label="Display name" help="Shown on your profile." required error={$name.length > 30 ? "Too long" : null}>
    <TextInput bind:value={$name} />
  </Field>
);

// Bound to a schema field inside a Form
export const Custom = () => (
  <Form schema={{ email: { type: "email", label: "Email", required: true } }}>
    <Field name="email" help="We never share it." />
  </Form>
);
```

## Common mistakes

- Giving `name` without a surrounding form or `form` prop: nothing is looked up and the children are wrapped as is.
- Wrapping a checkbox or radio group without `group`: the label then points at one input; use `group`.
- Putting two controls in one Field: the label links to a single control.
