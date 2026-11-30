`DEFAULT_CATEGORIES` is the list of consent categories the consent manager starts with. Each entry has an `id`, an
English `title` and `description` (the consent UI translates them) and, for one of them, `required: true`. You use it as
a starting point: show it, extend it, or filter it when you configure your own categories.

## When to use

- To define your own set: `configureConsent({ categories: [...DEFAULT_CATEGORIES, { id: "chat", title: "Live chat",
  description: "…" }] })`.
- To drop a category you do not use: `DEFAULT_CATEGORIES.filter((c) => c.id !== "marketing")`.
- To read the standard ids and texts, for example in a test or a policy page.

## The five categories

- `necessary` — "Strictly necessary": sign-in, security and the consent choice itself. `required: true`, so it is always
  on and cannot be refused.
- `preferences` — remembers settings such as language, theme and layout.
- `analytics` — anonymous usage statistics and error reports.
- `marketing` — personalised content and advertising measured across sites.
- `thirdParty` — embedded maps, videos and widgets from other providers that may set their own cookies.

Only the `necessary` entry is required; the other four start refused until the person agrees.

## How it works

It is a plain array exported as a constant, and it is the default value of `config.categories` in the consent manager.
The consent manager builds its set of valid ids from the list in force: only those ids can be saved or checked, and an
id that is not in the list is treated as not granted. `required` entries are always true in `has()` and in the stored
choices.

## Example

```ts
import { configureConsent, DEFAULT_CATEGORIES } from "march/managers";

configureConsent({
  categories: [
    ...DEFAULT_CATEGORIES.filter((c) => c.id !== "marketing"), // we show no ads
    { id: "chat", title: "Live chat", description: "Support chat from our provider; it may set cookies." },
  ],
});
```

## Common mistakes

- Mutating the exported array in place: copy it first (`[...DEFAULT_CATEGORIES]`).
- Replacing `categories` without a `required` entry: nothing is marked as always on.
- Checking a category (`consent.has("chat")`) that you did not put in the list.
