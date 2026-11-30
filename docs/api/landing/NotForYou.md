`NotForYou` is the honest anti-landing block: it says plainly who the product is **not** for, and optionally who it is
for. Telling people when to walk away builds trust and filters out visitors who would only churn. With `check`, the list
becomes interactive: each line is a card the visitor can tap to strike out ("that is not me"), and a verdict line sums
up how many still apply.

## When to use

- A "this is not for you if…" section on a product page: **NotForYou**.
- A feature-by-feature comparison against alternatives: `HonestCompare`.
- A plain list of benefits: `FeatureGrid` with `variant="list"`.
- A true/false survey with real answers stored: a form, not this block.

## How it works

`items` are the "not for you" lines: `{ text, detail?, instead? }` (`text` is the line, `detail` one more sentence,
`instead` the positive side). `forYou`, if given, is a second list of the same shape, drawn beside the first with
check marks. `title` and `forYouTitle` head the two lists (defaults "Not for you if…" and "For you if…"; `false`
removes a heading).

Each line is a `ListRow` with a round mark: a cross on a "not" line, a tick on a "for" line. `mark={false}` removes the marks;
`mark={(state, item, index) => content}` draws your own, with `state` `"not"`, `"marked"` or `"for"`.

With `check`, the "not" lines become toggle cards (a button with `role="checkbox"`):

- At first each card is "red" and says "That's me" (`meLabel`) with a small hint "Not you? Tap it!" (`hint`).
- A tap strikes the line out, turns it green, flips the cross to a tick with a motion, changes the hint to "Not you"
  (`markedHint`) and reveals the item's `instead` text. Another tap undoes it.
- A verdict line (a polite status) is shown under the lists. By default it says "Strike out the lines that are not you.",
  then "2 of 4 still apply. Worth a closer look before you decide.", then "None of these is you. Good: read on." (see
  `notForYouVerdict`). `verdict={(n, total) => content}` replaces it, `verdict={false}` removes it.
- `onCheck(marked)` is called with the sorted indexes of the struck-out lines after every tap.

`variant`: `cards` (default) or `list` (plain lines with a rule between them). The `forYou` list is never checkable.

## Props

- `items` (required), `forYou`, `title`, `forYouTitle`.
- `check`, `verdict`, `onCheck`, `meLabel`, `hint`, `markedHint` — the interactive mode.
- `variant`, `mark`, `class`.

## Example

```tsx
import { NotForYou } from "march/landing";

function Honest() {
  return <NotForYou
    check
    title="This might not be for you if…"
    forYouTitle="This is for you if…"
    meLabel="That's me"
    items={[
      { text: "You need an on-premise installation", detail: "We are cloud only.", instead: "You are happy with a hosted service." },
      { text: "You want a 500-page admin template", instead: "You prefer building from small parts." },
      { text: "You need Internet Explorer support" },
    ]}
    forYou={[
      { text: "You ship a web app with a small team" },
      { text: "You care about speed and accessibility" },
    ]}
    onCheck={(marked) => console.log("struck out:", marked)}
  />;
}
```

## Accessibility and keyboard

A checkable card is a real button with `role="checkbox"` and `aria-checked`, so Tab reaches it and Enter or Space toggles it.
The round marks are decorative, as are the "That's me" label and hint (the card's own text carries the meaning). The verdict
is a polite live region, so the new result is announced after each toggle.

## Common mistakes

- Using `check` with only one item: the verdict reads "None of these is you" after one tap; give at least three.
- Putting the positive text in `detail`: `detail` is always visible; `instead` is revealed only after a line is struck out.
- Expecting `forYou` lines to be tappable: only the "not for you" list is interactive.
- Mean or mocking lines: the block works because it is generous; keep each line specific and kind.
