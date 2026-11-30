`registerInput` teaches the schema forms which component to draw for a field type. When `<Form>`, `renderFields()` or
`form.field()` renders a schema field, it asks the input registry for a component: the entry for `field.type`
(`"email"` → `EmailInput`, `"date"` → `DatePicker`, …) or, when the field has a `control`, the entry named by it.
`registerInput(type, Component)` adds your own entry or replaces a built-in one.

## When to use

- A field needs a control March does not ship (an IBAN box, a rating picker, a map point): register it once at app
  start and every form in the app can use it by name.
- You want every `"date"` field in the app to use your own date picker: register under the built-in name `"date"`.
- Only one field needs a special control: skip the registry and pass the component directly,
  `{ type: "text", control: IbanInput }`. A registry entry is for reuse.
- A field you want to render yourself outside a schema: use the component directly (`<IbanInput bind:value={$iban} />`).

## How it works

The registry is a module-level map from a name to a component. `registerInput` sets one entry (an existing name is
replaced); nothing re-renders, so call it before the forms that need it are drawn. `inputFor(field)` resolves in this
order: `field.control` when it is a function (used as is); otherwise the name `field.control ?? field.type` looked up in
the map; a name that is not in the map falls back to `TextInput`. The built-in names are `text`, `textarea`, `password`,
`email`, `url`, `phone`, `number`, `int`, `money`, `percent`, `bool`, `switch`, `date`, `datetime`, `time`, `daterange`,
`pick`, `select`, `radio`, `segmented`, `combobox`, `multi`, `checkboxes`, `list`, `keyvalue`, `json`, `markdown`,
`color`, `file`, `code`, `slider` and `hidden`. The larger ones (dates, editors, file upload, pickers, color) are loaded
the first time a form shows one, with a text-input-sized skeleton in the meantime.

The registered component is called once per field with an object of props: `id` (the control's DOM id, so the label
points at it), `name`, `field` (the whole field definition), a live `value` getter, `setValue(v)` to write the value
back, `onBlur()` (marks the field touched and may validate), live `disabled` and `readonly` getters, `options` when the
field has them, and every other key of the field definition (`placeholder`, `min`, `max`, …) plus the field's `props`
object.

## Parameters

- `type` — the name to register: a field `type` (`"iban"`) or a `control` name. Registering a built-in name replaces it
  for the whole app.
- `Component` — a function taking one props object and returning a node. `null` registers "no input": the field is not
  drawn (this is how `"hidden"` works).

Returns nothing.

## Example

```tsx
import { registerInput, Form } from "march/ui";
import { schema, fieldType } from "march/schema";

// a minimal control: read props.value (a getter), write with props.setValue
function IbanInput(props: { id: string; value: string; setValue(v: string): void; onBlur(): void; disabled: boolean }) {
  return <input
    id={props.id}
    value={() => props.value ?? ""}
    disabled={() => props.disabled}
    on:input={(e: Event) => props.setValue((e.target as HTMLInputElement).value.toUpperCase().replace(/\s/g, ""))}
    on:blur={props.onBlur}
  />;
}

// 1. register the schema type (value coercion / validation), 2. register the control for it
fieldType("iban", { coerce: (v) => String(v ?? ""), empty: "" });
registerInput("iban", IbanInput);

const Payout = schema({ owner: { type: "text", required: true }, account: { type: "iban", label: "IBAN" } });
export const PayoutForm = () => <Form schema={Payout} onSubmit={(v) => console.log(v)} />;
```

## Common mistakes

- Registering a control for a type the schema does not know: `schema()` throws `unknown field type "iban"` until the
  type is declared with `fieldType()` (see `march/schema`). To reuse a built-in type, use `control` instead:
  `{ type: "text", control: "iban" }`.
- Registering after the form was drawn: forms that already rendered keep the old component.
- Forgetting to put `props.id` on the focusable element: the label and the error text are wired to that id.
- Destructuring props (`const { value } = props`): `value` is a getter, so read it inside a function or an effect to
  keep it live.
- A control made of several focusable parts (a group of boxes) needs a group label instead of `label for`; the built-in
  group controls are known to the form, a custom one is labelled like a single control.
