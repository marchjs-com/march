`registerPages` adds pages to the list the command palette searches. Each page is a small record (`id`, `title`, `href`,
and optionally `group`, `keywords`, `icon`); when someone presses Ctrl/⌘+K and types "bill", the palette ranks the
registered pages with typo-tolerant matching and navigates to the chosen `href`.

## When to use

- You use `NavMenu` or `NavSidebar`: you do not need it. They register their own items automatically (every item with an
  `href`), unless you pass `palette={false}`.
- Pages that are not in a menu (a settings sub-page, a report, a page behind a tab) should still be reachable from the
  palette: register them here.
- Pages that exist only for some users or only after loading (a project list fetched from the server): pass an accessor
  so the list follows your data.
- Actions that do something instead of navigating: use `registerCommands`, which takes `run` functions or `action()`
  objects.

## How it works

`registerPages(list)` appends `list` to a shared signal of lists and returns a function that removes it again. `list` is
either an array or a function returning an array (or `null` / `undefined`); a function is read inside the palette's
search, so signals it reads keep the entries current. When it is called inside a component or an effect, the list is
removed automatically when that owner is disposed, so a page that registers its own entries cleans up on its own. Call
the returned function for an early removal; calling it twice is harmless. `pages()` flattens every registered list into
one reactive array; the palette reads that.

Each `PageEntry` has `id` (stable, unique), `title` (text or a function, so translations follow the locale), `href`
(where to go), `group` (a section heading in the results), `keywords` (extra words that match but are not shown) and
`icon`.

## Parameters

- `list` — `PageEntry[]`, or `() => PageEntry[] | null | undefined`. `null` / `undefined` means "no pages".

## Returns

An unregister function `() => void`.

## Example

```tsx
import { registerPages } from "march/ui";
import { t } from "march/i18n";

function BillingSection(props: { invoices: () => { id: string; number: string }[] }) {
  // static pages that are not in the menu
  registerPages([
    { id: "billing-plan", title: () => t`Plan and billing`, href: "/billing/plan", group: "Billing", keywords: "subscription upgrade" },
  ]);
  // a list that follows loaded data: the function re-reads props.invoices
  registerPages(() => props.invoices().map((i) => ({ id: `inv-${i.id}`, title: `Invoice ${i.number}`, href: `/billing/invoices/${i.id}`, group: "Invoices" })));
  return <h2>Billing</h2>;
}
```

## Common mistakes

- Registering the same `id` twice: both entries are listed. Keep ids unique, or remove the first list before adding a
  new one.
- Registering a menu's items again by hand: NavMenu / NavSidebar already did; the palette would show duplicates.
- Registering inside a component that is drawn many times: each render adds another copy (cleaned up
  only when that render's owner is disposed).
- `href` is a route of the app, not a function; use `registerCommands` with `run` for anything that is not navigation.
