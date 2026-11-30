`formatIssues()` turns the result of `checkHtml` into readable text: one line per issue, prefixed with the file it came
from. It is what `march seo check` prints, and it is handy for your own CI script or a dev-tool panel.

## When to use

- After `checkHtml`, to print the issues to a terminal or log.
- For a UI list, map over the issues yourself: this function is for plain text.

## How it works

Each issue becomes `file: error title ...` or `file: warn  description-length ...`: the file name, the level (`error`,
or `warn` followed by a space so the columns line up), the rule id padded to 18 characters, and the message. Lines are
joined with `\n`; an empty list gives an empty string, so you can print the result only when it is not empty.

## Parameters

- `file` — the name shown at the start of every line (a path, a URL, a route).
- `issues` — the `SeoIssue[]` from `checkHtml`.

## Returns

A string, one line per issue.

## Example

```ts
import { checkHtml, formatIssues } from "march/seo";

const html = "<html><head><title>Hi</title></head><body><img src=\"/a.png\"></body></html>";
const text = formatIssues("index.html", checkHtml(html));
// index.html: error description        missing <meta name="description">
// index.html: error canonical          missing <link rel="canonical">
// index.html: error img-alt            1 <img> without alt: /a.png
// index.html: warn  lang               <html> has no lang
// …
if (text) console.log(text);
```

## Common mistakes

- Parsing the output: the format is for people; read the `SeoIssue` objects instead.
- Printing it when nothing is wrong: an empty string prints an empty line, so test it first.
