`UrlInput` is a `TextInput` preset for web addresses: a website, a profile link, a webhook endpoint. It renders the
same single-line `<input>` with the same value model, Field wiring, prefix / suffix and error line, and sets what a URL
field needs: `type="url"`, the URL keyboard on phones (`inputmode="url"`, with `/` and `.com` keys), `"https://"` as the
placeholder so the person sees the expected form, and trimming, so spaces around a pasted link never reach your value.

## When to use

- A field that holds one web address: **UrlInput**.
- A route inside your own app chosen from a list: **Select** or **Combobox** over the routes.
- A list of links: **ListEditor** (an array of strings).
- An address that must be checked as you type (scheme required, format shown): a TextInput with the `webUrl()` mask
  from `march/mask/presets`.

## How it works

`UrlInput(props)` calls `TextInput` with a props view in which `type` and `inputmode` are always `"url"`,
`placeholder` is yours or `"https://"`, and `transform` is always `(v) => v.trim()`. Everything else passes through and
stays live, so the TextInput behaviour applies: the value is written on every keystroke (trimmed), `onChange(text)` is
called, outside changes update the input without moving the caret, and inside a `<Field>` the label, id and error come
from the field. Unlike EmailInput it does not set `autocomplete`; give one (`"url"`) when the browser should offer saved
addresses.

The placeholder is only a hint. UrlInput does not add `https://` to what is typed and does not validate the address:
`example.com` is stored as `example.com`. Normalise it where you save it, or validate with the schema
(`{ type: "url" }` in march/schema) or the `webUrl()` mask.

## Props

All the props of **TextInput**, with these differences:

- `type`, `inputmode` — fixed to `"url"`.
- `placeholder` — default `"https://"`; pass your own text (`"https://your-site.com"`), or `""` for none.
- `transform` — fixed to trimming; your own is replaced.
- `autocomplete` — not set by default (TextInput's behaviour).
- `value` / `bind:value` (`string`, default `""`), `prefix` / `suffix`, `error`, `errorSpace`, `maxLength`,
  `readonly`, `disabled`, `required`, `invalid`, `aria-label`, `class`, `ref`, `onKeyDown`, `onPaste`, `onFocus`,
  `onBlur` — as on TextInput.

## Events

`onChange(text)` with the trimmed text on every change; `onKeyDown`, `onPaste`, `onFocus`, `onBlur`.

## Example

```tsx
import { UrlInput, Field } from "march/ui";
import { Icon, link } from "march/icons";

function ProfileLinks(props: { save: (site: string) => void }) {
  let $site = "";
  // add the scheme when the person typed a bare domain
  const normalise = (v: string) => (v && !/^[a-z][a-z0-9+.-]*:/i.test(v) ? `https://${v}` : v);
  return <Field label="Website" help="Shown on your public profile">
    <UrlInput bind:value={$site} prefix={<Icon of={link} />}
      onBlur={() => { $site = normalise($site); props.save($site); }} />
  </Field>;
}
```

## Accessibility and keyboard

A native `<input type="url">` named by its Field or `aria-label`, errors tied with `aria-invalid` and
`aria-describedby`. The placeholder is not a label: always give a Field label or `aria-label`, since `"https://"` alone
does not tell what the address is for.

## Common mistakes

- Treating the `"https://"` placeholder as a value: it disappears on the first keystroke and is never stored.
- Expecting `example.com` to become `https://example.com`: normalise the value yourself.
- Using UrlInput instead of a label: the placeholder does not name the field for screen readers.
- Passing your own `transform`: it is replaced by trimming; transform the value where you save it.
