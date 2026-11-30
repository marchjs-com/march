`isSafeLink(url)` says whether an address is safe to put in a link. It lets through ordinary web and mail links and
relative paths, and refuses anything that could run code or load something unexpected (`javascript:`, `data:`,
`vbscript:`, odd schemes). March's Markdown renderer and its HTML sanitizer use it, and you should use it any time a link
address comes from somebody else (a profile field, a comment, a CMS).

## When to use

- Before putting a user-supplied address in `href`: `<a href={isSafeLink(u) ? u : undefined}>`.
- Writing your own renderer for rich content.
- Links in Markdown or sanitized HTML: nothing to do; `Markdown`, `markdownNodes` and the rich-text sanitizer check
  every link already.
- Deciding whether to open a link in a new tab, or whether it is on your own site: this function does neither.

## How it works

The text is first cleaned: control characters and spaces are removed (browsers ignore them inside a scheme, which is a
classic trick: `java\tscript:`). Then the result must be non-empty and one of:

- starts with `http://` or `https://`, `mailto:` or `tel:` (any letter case);
- a path from the site root (`/docs`), but **not** `//host` (a protocol-relative address that points elsewhere);
- a fragment (`#top`) or a path starting `./` or `../`;
- a plain relative address with no scheme at all (`docs/page.html`, `?page=2`), provided there is no colon before the
  first `/`, `?` or `#`.

Anything else, such as `javascript:alert(1)`, `data:text/html,…`, `ftp://…`, `file:///…` or `//evil.example`, is `false`.
It reads the text only; it never loads or resolves the address.

## Parameters

- `url` — anything; it is converted to text (`null` and `undefined` count as empty and are unsafe).

## Returns

`true` when the address may be linked, otherwise `false`.

## Example

```tsx
import { isSafeLink } from "march/ui";

function Website(props: { url: string | null }) {
  // a profile field typed by a user: show a link only when it is safe
  return <If when={isSafeLink(props.url)}>
    <a href={props.url as string} rel="noopener noreferrer nofollow" target="_blank">{props.url}</a>
    <Else><span class="muted">No website</span></Else>
  </If>;
}
```

## Common mistakes

- Checking the address and then using a different string: validate the exact value you put in `href`.
- Assuming a safe link is a trustworthy site: it only guarantees the kind of address, not where it leads. Add
  `rel="noopener noreferrer"` for outside links.
- Using it for `ftp:` or custom app schemes (`slack://`): they are refused on purpose; handle them yourself.
