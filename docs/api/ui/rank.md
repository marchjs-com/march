`rank(query, items)` filters a list by what the person typed and sorts the matches best-first, forgiving typos and
abbreviations. It is the search used by `NavMenu`'s filter, search boxes and the command palette: typing `usr` finds
"Users", `ul` finds "User list", `kullanici` finds "Kullanıcı". You call it when you build your own searchable list.

## When to use

- A filter box over a list of items with titles: `rank(query, items)`.
- A single yes/no match or a number for one item: `score(query, title, keywords)` (same module), which `rank` uses.
- Only comparing text without accents or case: `fold(text)`.
- Searching server-side or very large collections: rank on the server, or filter the list down before calling it.

## How it works

For each item it computes a score from the title (and optionally keywords, counted at 70 %), and keeps items with a
score above 0, best first. Items with equal scores keep their original order. An empty query matches everything.

Every word of the query must match something. Per word, the best of these wins:

1. the text starts with it (100) or a word equals it (95);
2. a word starts with it (85);
3. it appears anywhere inside (60);
4. initials: `ul` for "user list" (55);
5. abbreviation: letters in order inside one word with the same first letter, `usr` for "users" (35);
6. a small typo, for words of 4+ letters: one mistake allowed, two for 7+ letters.

Scores of the words are averaged. A query that is the **start of the title** gets a bonus, and shorter titles win
ties. Matching ignores case and folds accents and special letters, including the Turkish `İ` / `ı`.

## Parameters

- `query` — what was typed.
- `items` — the list to search.
- `get` — optional `(item) => ({ title, keywords })`. Not needed when the items already have `title` (and `keywords`).

## Returns

An array of `{ item, score }`, only the matching items, best first. `score` is a number: higher is better, 0 never
appears.

## Example

```tsx
import { rank, TextInput } from "march/ui";

const pages = [
  { id: "users", name: "Users", tags: "people accounts" },
  { id: "billing", name: "Billing", tags: "invoices payments" },
  { id: "settings", name: "Settings", tags: "preferences" },
];

function PageSearch() {
  let $q = "";
  // items keep their own shape: tell rank where the title and keywords are
  const results = () => rank($q, pages, (p) => ({ title: p.name, keywords: p.tags }));
  return <div>
    <TextInput bind:value={$q} placeholder="Search pages" />
    <ul><For each={results()}>{(r) => <li>{r().item.name}</li>}</For></ul>
  </div>;
}
```

## Common mistakes

- Forgetting `get` for items without `title`: every item then scores 0 and the list is empty.
- Expecting the original array to be reordered: a new array of wrappers is returned; read `.item`.
- Searching with an empty query and expecting no results: it returns all items in the original order.
