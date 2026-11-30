`shareUrl(draft, href?)` builds a link that opens the draft in a `ThemeEditor`: the current page address with a
`theme` query parameter holding `encodeDraft(draft)`. The editor reads it on start (when its `share` prop is on), so a
designer can send a colleague the exact theme they made without any server.

## When to use

- A "Share" button next to the editor: **shareUrl**.
- Reading the theme back from the address: **sharedDraft**.
- A token without an address: **encodeDraft**.

## How it works

`href` defaults to the current page (`location.href`, or `http://localhost/` where there is no `location`, such as
tests). The address is parsed with `URL`, `theme` is set (an existing `theme` parameter is replaced, other parameters
and the `#/route` hash stay), and the full address is returned. Nothing is uploaded; the theme is the link, so links
for full drafts are long.

## Parameters

- `draft` — a `ThemeDraft`.
- `href` — the address to build on. Default: the current page. Pass your editor page's address when you create links from
  elsewhere.

## Returns

The link, a string.

## Example

```tsx
import { shareUrl, ThemeEditor } from "march/components/composite/theme-editor";
import { CopyButton } from "march/ui";

export function Share() {
  let $draft = null; // bind:value gives the editor's draft
  return (
    <>
      <ThemeEditor bind:value={$draft} />
      <CopyButton text={() => ($draft ? shareUrl($draft, "https://app.example.com/theme") : "")} label="Copy link" />
    </>
  );
}
```

## Common mistakes

- Sharing a link to a page without a `ThemeEditor` or with `share={false}`: nothing will read it.
- Expecting the link to be short enough for any chat or SMS limit.
