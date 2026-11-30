`uuid()` is a mask for a UUID (a universally unique identifier), the 36-character id written `8-4-4-4-12`, like
`123e4567-e89b-12d3-a456-426614174000`. The dashes appear by themselves and only hexadecimal digits are taken.

## When to use

- A field where someone pastes or types an id from a database, an API or a log: **uuid**.
- Generating an id: `crypto.randomUUID()`; the mask is for input.

## How it works

The pattern is `hhhhhhhh-hhhh-hhhh-hhhh-hhhhhhhhhhhh` with `h` a hexadecimal digit (`0-9`, `a-f`); typed capitals are turned
into lower case. The dashes are literals, so a pasted id with dashes, without them, or with capitals is read the same. The
field is complete after 32 digits. The raw value is the 32 digits without dashes; with the masked value you get the usual
dashed form. The hint is the shape `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`.

There is no check: the mask does not test the version or variant nibbles, so any 32 hexadecimal digits form a complete
UUID. A nil id (all zeros) passes too.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { uuid } from "march/mask/presets";

export function Lookup({ open }: { open: (id: string) => void }) {
  let $id = "";
  return (
    <Field label="Order id">
      <TextInput
        bind:value={$id}
        mask={uuid()}
        maskValue="masked" /* the dashed form is what the API expects */
        onComplete={(s) => open(s.text)}
      />
    </Field>
  );
}
```

## Common mistakes

- Sending the raw value (no dashes) to an API that wants the dashed id; use `maskValue="masked"`.
- Assuming a complete value is a real UUID v4; no version is checked.
