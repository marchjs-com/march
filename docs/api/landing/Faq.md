`Faq` is a block of frequently asked questions: each question is a row that opens to show its answer. It answers the
objections a visitor has before they decide ("Is it free?", "Can I cancel?"), and it can add a search box that narrows
the list as they type. It is built on `Accordion`, so opening, closing and keyboard handling are already solved.

## When to use

- Pre-sale or help questions on a landing or support page: **Faq**.
- Any expandable list that is not questions and answers: `Accordion`.
- Long help articles with their own pages: a docs layout and search, not an FAQ.

## How it works

You pass `items`: `{ q, a, keywords? }`. `q` is the question text, `a` is the answer (text or any node), and `keywords` are
extra words that only search uses (synonyms, product names).

- **Layout.** `center` (default) is one column of questions. `split` puts a heading column at the start (your `title`,
  `lead` and a `contact` line, for example "Still stuck? Write to us") and the questions at the end; it stacks on phones.
  `title`, `lead` and `contact` appear only in `split`.
- **Opening.** Rows use the "separated" accordion look. By default one question is open at a time; `multiple` lets several
  stay open.
- **Search.** `search` shows a search box above the questions. Typing narrows the list with the shared fuzzy ranking: it
  ignores case and accents and tolerates typos, and it looks at the question, the `keywords` and the answer (when the
  answer is a string). Under the box a polite line says "3 of 12 questions" (`count={false}` removes it). If nothing matches,
  an empty-state line is shown instead of the list.
- **Texts.** `labels` replaces the search placeholder / name (`search`), the count line (`count(shown, total)`) and the
  empty message (`empty`); the defaults are translated.
- **Entrance.** In `split`, the heading column enters with a `Reveal` (`reveal`, default `"up"`; `"none"` switches it off).
- `items` is read when the component is created. For a changing list, create the component again.

## Props

- `items` (required) — the questions.
- `layout` — `"center"` (default) or `"split"`. `title`, `lead`, `contact` — the heading column of `split`.
- `search` — show the search box. `count` — the result count (default true). `multiple` — several open at once (default
  false).
- `labels`, `reveal`, `class` — as above (`class` goes on the root `.m-faq`).

## Example

```tsx
import { Faq } from "march/landing";

function Questions() {
  return <Faq
    layout="split"
    title="Questions, answered"
    lead="Can't find what you need? We reply within a day."
    contact={<a href="mailto:hello@example.com">hello@example.com</a>}
    search
    items={[
      { q: "Is March free?", a: "Yes. It is open source under the MIT licence." },
      { q: "Does it work without a server?", a: "Yes, it builds to static files.", keywords: "static hosting cdn" },
      { q: "Can I use it with TypeScript?", a: <p>Yes. Types ship with the package.</p> },
    ]}
  />;
}
```

## Accessibility and keyboard

Each question is a button inside the accordion: Tab moves between them, Enter or Space opens and closes, and the open
state is exposed to screen readers. The search box has an accessible name (`labels.search`) and the result count is a
polite live region, so the number of matches is announced after typing.

## Common mistakes

- Passing `title` or `lead` with the default layout: they are only drawn in `split`.
- Putting markup in `q`: it is a string (it is also used for search and as the row's id). Put markup in `a`.
- Repeating a question: it works (a repeated `q` gets its place added to its accordion id, so each row opens on its own), but
  readers see two identical headings; reword one.
- Relying on search to find words inside a node answer: only a string answer is searched; add `keywords`.
