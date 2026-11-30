`inputFor(field)` answers "which input component draws this schema field?". A March schema describes a field with a
`type` (`"text"`, `"email"`, `"date"`, `"money"`…); `inputFor` maps that type to the matching component (`TextInput`,
`EmailInput`, `DatePicker`, `MoneyInput`…). `<Form>`, `<Field>` and the record editor call it to build a form
automatically from a schema. You use it when you render a schema field yourself.

## When to use

- Rendering a field of a schema in your own layout: `const Input = inputFor(field); Input({ … })`.
- Auto-building a whole form: use `<Form>` (it calls `inputFor` for every field).
- Adding your own field type: declare the type with `fieldType("iban", …)` (from `march/schema`, so schemas accept it) and
  register its component with `registerInput("iban", IbanInput)`; then `inputFor` finds it for any field with
  `type: "iban"`.
- Using a specific component for one field only: set `control` on the field (a component, or the name of a registered
  one); no registration needed.

## How it works

The lookup is, in this order:

1. `field.control` is a **function**: it is returned as it is (a component of your own for this one field).
2. otherwise the key is `field.control` (a registered name) or, when absent, `field.type`.
3. If the key is registered, its component is returned. `hidden` fields map to `null`: nothing is drawn.
4. An unknown key falls back to `TextInput`, so a typo in a type still gives an editable field.

The built-in table covers text-like types (`text`, `textarea`, `password`, `email`, `url`, `phone`), numbers (`number`,
`int`, `money`, `percent`), choices (`bool`, `switch`, `pick` / `select`, `radio`, `segmented`, `checkboxes`, `combobox`,
`multi`), dates (`date`, `datetime`, `time`, `daterange`), `list`, `keyvalue`, `json`, `markdown`, `color`, `file`,
`code`, `slider`. The larger ones (dates, editors, file upload, pickers) are loaded the first time a form shows one, with a
skeleton of an input in their place; a form of text fields does not download them.

## Parameters

- `field` — a schema field (`{ type, control?, … }`).

## Returns

An input component (any function taking an object of props), or `null` for `hidden` fields. Call it with the control
props: `value`, `onChange`, `id`, the field's own options and so on.

## Example

```tsx
import { inputFor, registerInput } from "march/ui";
import { schema, fieldType } from "march/schema";

// one custom type, used by name in any schema
function IbanInput(props: { value?: string; onChange?: (v: string) => void }) {
  return <input value={props.value ?? ""} on:input={(e: Event) => props.onChange?.((e.target as HTMLInputElement).value.toUpperCase())} />;
}
registerInput("iban", IbanInput);   // which component draws it
fieldType("iban", { coerce: (v) => String(v ?? ""), empty: "" });   // so a schema accepts the type

const fields = schema({ name: { type: "text" }, account: { type: "iban" } }).fields;

function Preview() {
  return <div>
    <For each={fields}>{(f) => {
      const Input = inputFor(f());
      return Input ? <label>{f().label}<Input value="" /></label> : null;
    }}</For>
  </div>;
}
```

## Common mistakes

- Treating the result as always present: it is `null` for a `hidden` field.
- Registering a type after the form has rendered: registration affects forms built afterwards.
- Expecting an error for an unknown type: it silently becomes a text input.
