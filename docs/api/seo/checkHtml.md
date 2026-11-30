`checkHtml()` audits one rendered HTML page for the basics search engines and link previews need: a title, a
description, a canonical link, image alt text, a language, one `<h1>`. It is what `march seo check` runs on every built
`.html` file, and it also works on a string in a browser or a test (`document.documentElement.outerHTML`). It reads
text only; no DOM is needed.

## When to use

- In CI, to fail a build when a page lost its title or canonical link.
- In a test of your prerendered output, or a dev tool that scores the current page.
- For checking a head you resolve yourself, pass the HTML from `headToHtml` inside a minimal page.

## How it works

The page is scanned into tags (`scanTags`), then each rule adds an issue. Issues have a `level`, a short `rule` id and a
`message`.

Errors (what search engines need): `title` (missing or empty), `description` (no `<meta name="description">`),
`canonical` (no canonical link) and `canonical-absolute` (the href is not `http(s)://…`), `img-alt` (an `<img>` with no
`alt` attribute; an empty `alt=""` is fine for decorative images), `json-ld` (a JSON-LD block that is not valid JSON).

Warnings (what most pages should have): `title-length`, `description-length`, `lang` (no `<html lang>`), `h1` (none, or
more than one), `viewport`, `og-image` (an `og:title` without `og:image`).

A page with `robots` containing `noindex` is not asked for a canonical link.

## Parameters

- `html` — the page as text.
- `opts` — `SeoCheckOptions`:
  - `canonical` — default `true`; pass `false` for hash-routed apps, where there is no per-route canonical.
  - `titleMax` — recommended title length, default `60`.
  - `descriptionRange` — `[min, max]`, default `[50, 160]`.

## Returns

An array of `SeoIssue` `{ level: "error" | "warn", rule, message }`; empty when everything passes.

## Example

```ts
import { checkHtml, formatIssues } from "march/seo";
import { readFileSync } from "node:fs";

const issues = checkHtml(readFileSync("dist/about/index.html", "utf8"), { titleMax: 70 });
if (issues.some((i) => i.level === "error")) {
  console.error(formatIssues("about/index.html", issues));
  process.exit(1);
}
```

## Common mistakes

- Checking the empty shell of a client-rendered app: only prerendered or server-written HTML has the real head.
- Treating warnings as optional everywhere: a missing `og:image` or `<h1>` is cheap to fix and affects previews.
