`renderFields` draws the inputs of a form: one `<Field>` (label, control, help text and error message) for each schema
field, laid out in a column or a grid. It is the part of `<Form>` that turns a schema into inputs, exported so you can
place those inputs inside your own markup.

## When to use

- You want the auto-generated fields but not `<Form>`'s submit bar or fieldsets: build the form with `useForm`, draw the
  fields with `renderFields`, and add your own buttons.
- A form is split over tabs or steps: call `renderFields(form, ["name", "email"])` in one tab and
  `renderFields(form, ["address", "city"])` in the next; all share one controller.
- Every field in a plain list, nothing special: `<Form schema={…} />` already calls it.
- Full control of one field's position: `form.field("email")` (one `<Field>`), or `<Field name="email" />` inside a
  `<Form>` with children.

## How it works

`renderFields` runs once and returns a `<div>`: class `m-form-stack` (one column) or `m-form-grid m-cols-N` (a grid).
Inside, every field name is checked once: fields with `hidden: true` or `type: "hidden"` are skipped for good. For the
rest, each slot is reactive: it draws a `<Field form name>` while the schema's `isActive(name, form.values)` is true and
removes it when it turns false. That is how `when: (values) => …` conditions show and hide fields live as the user types.
Each `<Field>` picks its control with `inputFor(field)` (see `registerInput`), wires `id`, `aria-invalid` and
`aria-describedby`, and connects the value to `form.values`.

## Parameters

- `form` — the controller from `useForm` (or `useFormContext()` inside a `<Form>`).
- `names` — which fields to draw, in the order given. `null` / `undefined` draws every schema field in schema order.
  Names that are hidden or unknown are skipped.
- `layout` — an object: `layout: "stack"` (default) or `"grid"`; `cols` is the column count of the grid (default 2).

## Returns

An `Element` (the `<div>`), ready to be placed in your markup. It is not a signal; call it once per place it should
appear.

## Example

```tsx
import { useForm, renderFields, Button } from "march/ui";

function Signup(props: { create: (v: { email: string; plan: string; company?: string }) => Promise<void> }) {
  const form = useForm(
    {
      email: { type: "email", required: true },
      plan: { type: "select", options: ["free", "team"], required: true },
      // shown only for the team plan
      company: { type: "text", when: (v) => v.plan === "team", required: true },
    },
    { plan: "free" },
    { onSubmit: props.create },
  );
  return <form on:submit={(e: Event) => form.submit(e)}>
    {renderFields(form, null, { layout: "grid", cols: 2 })}
    <Button type="submit" variant="primary" loading={() => form.submitting()}>Create account</Button>
  </form>;
}
```

## Common mistakes

- Expecting a submit bar: `renderFields` draws fields only; use `<Form>` or `<FormActions>`.
- Calling it with `names` that do not exist in the schema: they are silently dropped.
- Putting the same field in two places on one screen: both would use the same control id.
- Drawing fields without wiring `on:submit` to `form.submit`: nothing validates or submits.
