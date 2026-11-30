`encodeDraft(draft)` turns a theme draft into one lossless text: the draft's JSON, as UTF-8
bytes, written as base64url (letters, digits, `-`, `_`, no `=` padding). The text can sit in a query string without
escaping, which is how a theme travels in a share link, and how `draftCss` keeps the draft inside the stylesheet.

## When to use

- Put a theme into a URL, a QR code or a database field as a single token: **encodeDraft**.
- A complete link to the editor: **shareUrl(draft)** (it calls `encodeDraft` and sets `?theme=`).
- A readable file: **draftJson** (pretty JSON) or **draftCode** (a `defineTheme` module).

## How it works

There is no compression and no encryption. The code is roughly a third longer than the JSON, and a full draft is a
few kilobytes, so a share link is long (browsers and chat apps handle it; some services cut very long URLs).
Anyone with the link can read the theme, which is the point: nothing is uploaded, the theme is in the link. The
reverse, `decodeDraft`, normalises what it reads, so a code made by an older version still opens.

## Parameters

- `draft` — a `ThemeDraft`.

## Returns

The code, a string.

## Example

```ts
import { encodeDraft, decodeDraft, draftFromColor } from "march/components/composite/theme-editor";

const draft = draftFromColor("#0e7490", "Ocean");
const code = encodeDraft(draft);
const url = `https://app.example.com/settings?theme=${code}`; // safe without encodeURIComponent
console.log(decodeDraft(code)?.id); // "ocean"
```

## Common mistakes

- Treating the code as a secret: it is only encoded.
- Comparing codes to detect equal themes: key order and optional fields can differ; compare `draftJson` of normalised drafts instead.
