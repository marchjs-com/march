`webUrl()` is a mask for a web address field. It keeps spaces out and checks, once the text is finished, that it is a
complete `http` or `https` address with a real-looking host. It does not add `https://` for the user.

## When to use

- A "website" or "link" field in a profile or a settings form: **webUrl**.
- Only a keyboard hint without checks: `TextInput type="url"`.
- The check alone: `url` from `march/mask/validators`.

## How it works

It is a text mask: any character except whitespace, the URL keyboard (`inputmode="url"`) and the autofill hint `url`.
When the text is finished it is passed to the same check as `url()`: it must start with a scheme, `https://` or `http://`
(`example.com` alone is not valid); the host must end in a dot and at least two letters (`example.com`, `bücher.de`), or be
`localhost` or a v4 address like `192.168.0.5`. A port, path and query are fine. Otherwise the message is "Enter a valid web
address".

With `{ https: true }` an `http://` address is refused as well, which suits a field whose link is later loaded by your
page.

The raw value is the text as typed, with no scheme added and no trailing slash changed. If you want to accept
`example.com`, add the scheme yourself before saving and before the check.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { webUrl } from "march/mask/presets";

export function Links() {
  let $site = "";
  return (
    <Field label="Website" hint="https://example.com">
      <TextInput bind:value={$site} mask={webUrl({ https: true })} />
    </Field>
  );
}
```

## Common mistakes

- Typing `example.com` and wondering why it is invalid: the scheme is required.
- Using the checked value as a trusted link; a valid format can still point anywhere, so keep `rel="noopener"` on it.
