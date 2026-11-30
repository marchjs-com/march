`MadeWithMarch` draws a small credit line, "Developed with MarchJS and 💗", where "MarchJS" is a link to the project. It
is entirely optional: March is MIT-licensed and nothing requires the line. If you want to say thanks, put it in your
footer or an "About" page; the component takes care of translation, word order, theme colours and right-to-left
layout so the line fits any app.

## When to use

- A credit in your own footer or about page: **MadeWithMarch**.
- The same line placed automatically by a `Layout` (in its footer when there is one, otherwise a small line in a
  corner): the Layout's `credit` feature, which loads this component for you.
- A comment in the built HTML instead of anything visible: `credit: true` in `march.config.js` adds
  `<!-- Built with MarchJS -->` to the built `index.html`.

## How it works

`MadeWithMarch` runs once and returns a `<p class="m-madewith m-madewith-<variant>">`. The sentence is **one
translatable message** with two placeholders, `Developed with {0} and {1}` (or `Developed with {0}` when the heart is
off). The component translates the message, then puts the link where `{0}` is and the heart where `{1}` is. Because
the whole sentence is one message, each language keeps its own word order: Turkish reads "MarchJS ve 💗 ile
geliştirildi". The full sentence and the heart's name ("Love") ship with their own Turkish texts, so Turkish needs no language pack
from you. If you need a different sentence, `text` hands you the two parts and you arrange them yourself.

- The link is an `<a class="m-madewith-link">` to `href` (default `MARCH_URL`, the one constant in `src/brand.js` that
  the console banner also uses). It opens in a new tab with `rel="noopener"`.
- The heart is a `<span role="img">` with an accessible name (default "Love", translated), so a screen reader says
  "love" instead of reading an emoji name.
- All colours are theme tokens (muted text, the primary colour for the link), so dark themes need nothing extra.

## Props

- `variant` — `"text"` (default: a plain line in secondary text colour), `"badge"` (an inline pill with a border and
  surface background), `"small"` (extra-small, faint text with an underlined link, for a page's last line). Reactive.
- `heart` — `true` / unset: 💗. `false`: no heart, the sentence ends at the link. A string or node replaces the emoji
  (`heart="☕"`).
- `heartLabel` — the heart's accessible name (string or accessor). Default "Love" (translated). Change it with your
  own mark ("Coffee").
- `link` — the link's text or node. Default "MarchJS".
- `href` — where the link points. Default `MARCH_URL`.
- `text` — `(link, heart) => content`: your own sentence. `link` is the anchor element, `heart` the heart element or
  `null` when `heart={false}`.
- `class` — extra classes on the paragraph.

## Example

```tsx
import { MadeWithMarch } from "march/ui";

function SiteFooter(props: { year: number }) {
  return <footer class="site-footer">
    <p>© {props.year} Acme Ltd.</p>
    {/* the default sentence, translated with the app's language */}
    <MadeWithMarch variant="small" />
  </footer>;
}

// a badge with your own mark
const AboutCredit = () => <MadeWithMarch variant="badge" heart="☕" heartLabel="Coffee" />;

// your own sentence around the two parts
const Custom = () => <MadeWithMarch link="March UI" text={(link, heart) => <>Built on {link} with {heart}</>} />;
```

## Accessibility and keyboard

The link is a normal link: Tab reaches it, Enter follows it, a focus outline shows on keyboard focus. The heart has
`role="img"` and an `aria-label`. Spacing uses logical properties, so the line reads correctly in right-to-left pages.
The link opens a new tab; say so in your own text if your site's style requires it.

## Common mistakes

- Concatenating translated pieces yourself ("Developed with" + link + "and" + heart): word order breaks in other
  languages. Use `text` only when the sentence must change, and translate it as a whole.
- Changing `heart` to another mark (`heart="☕"`) without `heartLabel`: screen readers still say "Love".
- Rendering it inside a `Layout` that already has the `credit` feature on: the line appears twice.
