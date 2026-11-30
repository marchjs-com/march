`FieldContext` is the channel through which `Field` tells the input inside it which **id** to use, which element is its
**label**, whether it is **invalid**, and which help / error elements **describe** it. It is a context key: `Field`
provides a value under it, and any control below reads the value with `useContext(FieldContext)`. The built-in inputs do this
already; the export exists for people writing their own custom input component.

## When to use

- Writing a custom control (a star rating, a colour swatch picker) that should be labelled and announced correctly when a
  user puts it in a `<Field>`.
- Using a built-in input: you never touch it; `TextInput`, `Select` and the others read it for you.
- Reading the form's state rather than the field's: use `useFormContext()`, a different context.

## Shape of the value

Outside any Field the value is `null` (the context's default). Inside, it is an object:

- `id`: the id the control's main element should have, so `<label for>` points at it.
- `labelId`: the id of the label element, for group controls that use `aria-labelledby`.
- `invalid()`: true while the field has an error message; use it for `aria-invalid`.
- `describedby()`: a space-separated list of the help and error element ids that currently exist; use it for `aria-describedby`.

## How it works

Field calls `provide(FieldContext, ctx)` while it renders, so the context belongs to that Field's subtree. `useContext`
walks up from the current owner (the component being built) and returns the closest value, so nested Fields each see
their own. Read it **while your component runs** (at the top of the function), not later inside a callback or timer,
because the lookup needs the current owner. `invalid` and `describedby` are functions so you can use them in reactive attributes.

## Example

```tsx
import { useContext } from "march";
import { FieldContext, Field } from "march/ui";

// A custom control that cooperates with <Field>
export function StarInput(props: { value: number; onChange: (n: number) => void }) {
  const field = useContext(FieldContext);        // null when not inside a Field
  return (
    <div
      role="slider" tabindex="0"
      id={field?.id}
      aria-valuenow={() => props.value}
      aria-invalid={() => (field?.invalid?.() ? "true" : null)}
      aria-describedby={() => field?.describedby?.() || null}
    >
      {() => "★".repeat(props.value)}
    </div>
  );
}

// <Field label="Rating" error={$msg}><StarInput value={$stars} onChange={(n) => ($stars = n)} /></Field>
```

## Common mistakes

- Reading it inside an event handler: by then there is no current owner and you get `null`. Read it at the top of the component.
- Assuming it is always set: outside a Field it is `null`, so use optional chaining.
- Writing to it yourself with `provide(FieldContext, ...)` to fake a Field: use `<Field>`, which also draws the label and messages.
