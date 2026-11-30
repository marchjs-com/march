`safeUrl(value, tag?)` checks that a URL is safe to put in an attribute such as `href` or `src`, and returns it unchanged,
or returns `"about:blank"` when it is not. It is what keeps `<a href={userInput}>` from turning a `javascript:` string
into a script that runs when clicked. March calls it for you on every URL attribute; you need it directly only when you
set such an attribute by hand.

## When to use

- You build an element yourself and assign `el.href = value` / `el.src = value` from data that people or servers control.
- You pass a URL to a library that navigates or loads it (`window.open`, `location.assign`).
- In JSX, `<a href={link}>`, `<img src={url}>` and friends are checked automatically: do nothing.
- An allow-list of your own hosts: `safeUrl` checks schemes only, not hosts.

## How it works

The text is trimmed and judged by its scheme (the part before the first `:`):

- **No scheme** (a relative URL: `/docs`, `a/b.png`, `?x=1`, `#top`): allowed.
- **`http:`, `https:`, `mailto:`, `tel:`, `sms:`**: allowed.
- **`blob:`** and **`data:image/png|jpeg|jpg|gif|webp|avif;…`**: allowed only when `tag` is `img`, `image`, `a`, `audio`, `video`
  or `source`; for any other tag they are blocked. Other `data:` types (HTML, SVG, text) are never allowed.
- **Everything else** (`javascript:`, `vbscript:`, `file:`…): blocked. In development a warning is logged
  (`blocked unsafe URL "…"`) and the function returns `"about:blank"`.

`null` and `undefined` become the empty string. The check is case-insensitive. The function does not read signals and
has no side effects apart from the development warning.

## Parameters

- `v` (`unknown`): the value, converted with `String()` and trimmed.
- `tag` (`string`, optional): the element's tag name in lower case, which decides about `blob:` and `data:image/…`. Without
  it those two are blocked.

## Returns

`string`: the trimmed URL if allowed, otherwise `"about:blank"`.

## Example

```tsx
import { safeUrl } from "march";

safeUrl("/pricing");                     // "/pricing"
safeUrl("https://marchjs.com");          // same
safeUrl("javascript:alert(1)");          // "about:blank"
safeUrl("data:image/png;base64,iVBOR", "img");   // allowed for an image
safeUrl("data:image/png;base64,iVBOR", "iframe"); // "about:blank"

// by hand: the destination comes from user content
function openExternal(link: string) {
  const a = document.createElement("a");
  a.href = safeUrl(link, "a");
  a.rel = "noopener noreferrer";
  a.click();
}
```

## Common mistakes

- Thinking it validates that the page exists or the host is trusted: it only filters dangerous schemes.
- Calling it and ignoring `"about:blank"`: a blocked link is replaced silently; check for it if you need to tell the user.
- Skipping it for `window.open(userUrl)`: JSX attributes are protected, direct calls are not.
- Passing already-encoded HTML as the value: it is a URL check, not an HTML sanitizer.
