`url(value, options?)` tells whether a text is a usable web address: `http` or `https`, with a host that looks real. It returns
`true` or `false`, and does not load anything.

## When to use

- Checking a link in your own code (a profile form, an import, before you put it in an `href`): **url**.
- A field that keeps spaces out and shows a message: the `webUrl()` mask from `march/mask/presets`, which uses this function.
- Only to read the parts of an address: `new URL(text)`; this function only answers yes or no.

## Parameters and returns

`value` is turned into text and trimmed, then given to `new URL`. It is `false` if that throws, which happens when there is no
scheme (`example.com`) or the text is not an address. The scheme must be `http:` or `https:`; with `{ https: true }` only
`https:`, so `javascript:` and `ftp:` links never pass. The host must be `localhost`, an IPv4-looking host
(`192.168.0.5`), or end in a dot and at least two letters (`example.com`, `shop.example.co.uk`, `bücher.de`). Hosts such as
`http://intranet` have no dot and fail. Path, query, fragment, port and credentials do not matter to the check.

The function checks shape, not reachability or safety: a passing link may point to any site.

## Example

```ts
import { url } from "march/mask/validators";

url("https://marchjs.com/docs");                   // true
url("http://localhost:3000");                      // true
url("http://example.com", { https: true });        // false: http refused
url("example.com");                                // false: no scheme
url("javascript:alert(1)");                        // false: wrong scheme
```

## Common mistakes

- Using `true` as a safety guarantee; a valid format can still be a link you do not want to follow.
- Adding `https://` to the user's text in one place and not the other; decide where it is added.
