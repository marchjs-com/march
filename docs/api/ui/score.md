`score(query, title, keywords?)` rates how well a typed query matches one item, as a number: `0` means "no match", and
higher means "better match". It is the ranking function behind the command palette, the `NavMenu` filter and search
boxes, and it forgives what people really type: wrong case, missing accents, initials, abbreviations and small typos.

## When to use

- You filter and sort your own list as the user types (a custom picker, a command list): call `score` for each item and
  keep the ones above 0, best first.
- You have a whole list and want the sorted result: use `rank(query, items, get?)` from the same module, which calls
  `score` for each item and returns `[{ item, score }]` in order. Prefer it over writing the sort yourself.
- Exact filtering ("contains this text") is enough: `String.includes` is simpler. `score` is for search that should feel
  forgiving.

## How it works

Both the query and the texts are first "folded": lower-cased, accents removed, and Turkish dotted / dotless i unified
(`İstanbul` and `istanbul` match). The query is split into words; **every query word must match** the title or the
keywords, or the whole score is `0`. A word's score is the best of these tests against the title (keywords count 70%):

| Test | Points |
|---|---|
| the title starts with the word | 100 |
| the word equals a whole word of the title | 95 |
| a title word starts with the word | 85 |
| the title contains it anywhere | 60 |
| the word is the initials of the title's words (`ul` for "user list") | 55 |
| its letters appear in order inside one word, same first letter, 3+ letters (`usr` for "users") | 35 |
| a typo: edit distance 1 for 4–6 letters, up to 2 for 7+ letters | 45 minus 10 per edit |

The final value is the average of the word scores, plus 20 if the title starts with the whole query, minus a small
penalty for long titles (so of two equal matches the shorter title wins). An empty query returns `1` for every item, so
"show everything" is the same call.

## Parameters

- `query` — what the user typed. Surrounding spaces are ignored.
- `title` — the text of the item that is shown.
- `keywords` — extra words that may match without being shown: a string or a list of strings. Default `""`.

## Returns

A number: `0` for no match, otherwise a positive score where higher is better (it is not limited to 100: the prefix
bonus can push it past).

## Example

```tsx
import { score } from "march/ui";

const commands = [
  { title: "Open settings", keywords: "preferences config" },
  { title: "Open dashboard", keywords: "home overview" },
  { title: "Sign out", keywords: "logout" },
];

function CommandList() {
  let $query = "";
  const results = () => commands
    .map((c) => ({ c, s: score($query, c.title, c.keywords) }))
    .filter((r) => r.s > 0)
    .sort((a, b) => b.s - a.s)
    .map((r) => r.c);
  return <div>
    <input placeholder="Type a command" bind:value={$query} />
    <ul><For each={results}>{(c) => <li>{c().title}</li>}</For></ul>
  </div>;
}
```

`score("sett", "Open settings")` finds the word start, `score("logot", "Sign out", "logout")` finds the keyword with a
typo, and `score("xyz", "Open settings")` is `0`.

## Common mistakes

- Treating the number as a percentage or comparing it across different queries: it only orders items for one query.
- Sorting without filtering `> 0`: non-matching items would be listed.
- Calling it on every key press for tens of thousands of items without limiting the list: it is fast, but it is a scan.
