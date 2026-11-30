`decodeDraft(code)` is the reverse of `encodeDraft`: it turns the URL-safe text code of a theme back into a complete,
valid `ThemeDraft`, or returns `null` when the text is not such a code. It is the engine behind share links
(`?theme=<code>`) and the comment `draftCss` writes at the top of the stylesheet.

## When to use

- You have only the code (from a link, a QR code, a database field): **decodeDraft**.
- You have a whole link: **sharedDraft(href)** finds the code in it and calls `decodeDraft` for you.
- You have unknown pasted text (JSON, CSS, link or code): **importTheme**, which detects the form.

## How it works

The code is base64url text (letters, digits, `-` and `_`, no padding). `decodeDraft` decodes it to UTF-8, parses the
JSON and runs `normalizeDraft`, so the result is always complete: missing fields get defaults, numbers are clamped to
their allowed ranges. Anything that fails on the way (not base64, not JSON, not an object with `light` and `dark`)
gives `null`; the function never throws.

## Parameters

- `code` — the string from `encodeDraft`.

## Returns

A `ThemeDraft`, or `null`.

## Example

```ts
import { decodeDraft, encodeDraft, presetCopy } from "march/components/composite/theme-editor";

const code = encodeDraft(presetCopy("neon"));
const back = decodeDraft(code);
console.log(back?.name); // "Neon (copy)"
console.log(decodeDraft("not a theme")); // null
```

## Common mistakes

- Passing the whole URL: use `sharedDraft(url)` for that.
- Trusting the result to be the exact input: it is normalised, so out-of-range numbers come back clamped.
