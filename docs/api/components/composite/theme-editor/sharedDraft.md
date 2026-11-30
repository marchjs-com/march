`sharedDraft(href?)` reads the theme that a share link carries. It looks for `theme=<code>` after a `?`, `#` or `&`
in the address and passes the code to `decodeDraft`. It returns the `ThemeDraft`, or `null` when the address has no
theme or the code is damaged. `ThemeEditor` calls it on start to open a theme someone sent you.

## When to use

- Open a theme from the address your own page was loaded with: **sharedDraft()**.
- Parse a link you received from somewhere else: **sharedDraft(link)**.
- You only have the code: **decodeDraft**.

## How it works

The default `href` is the current page address (`location.href`, or the empty string without a `location`). The
pattern is `[?#&]theme=([\w-]+)`, so it works for `?theme=…`, for `#/route?theme=…` hash routes and for
`&theme=…` after other parameters. It does not change the address: remove the parameter yourself (with the router or
`history.replaceState`) if you do not want it to stay in the bar.

## Parameters

- `href` — the address to look in. Default: the current page.

## Returns

A normalised `ThemeDraft`, or `null`.

## Example

```ts
import { sharedDraft, applyDraft } from "march/components/composite/theme-editor";

// at startup: if the page was opened from a share link, show that theme
const shared = sharedDraft();
if (shared) applyDraft(shared);

console.log(sharedDraft("https://x.dev/?a=1&theme=abc")); // null: "abc" is not a valid code
```

## Common mistakes

- Calling it before the router has put the hash in place: with hash routing read the address after navigation starts.
- Assuming a non-null result is trusted data: it is only well-formed. Colors are not checked against any palette.
