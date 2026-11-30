`queryParam(name, fallback?)` gives you one parameter of the address's query string (`?tab=billing`) as a small
reactive function. Call it to read the current value, call `.set(...)` to change it. Because the value lives in the URL,
the state survives a reload, can be bookmarked and shared, and works with the browser's back button; a plain signal
cannot do any of that.

## When to use

- State that should be part of the address: the selected tab, a search text, a sort order, a page number, a filter.
- Several parameters changed together, or arrays (`?tag=a&tag=b`): use `query()` and `setQuery()` from `march/router`.
- State that is private to the screen and nobody should link to (an open menu, a draft): a normal signal (`let $x`).

## How it works

`queryParam` reads the router's reactive `query()`, so anything that calls it inside JSX, a `computed` or an effect
re-runs when that parameter changes, and only then. It keeps no state of its own: the URL is the single source of truth.

- Reading returns a string. If the key is missing it returns `fallback` (default `""`). If the key is repeated
  (`?x=1&x=2`) the first value is returned.
- `.set(value)` calls `setQuery({ [name]: value })`: it merges into the query string, leaves the other parameters and
  the path alone, and **replaces** the current history entry (no new back-button stop). `null` or `""` removes the key.
  It returns a promise that resolves when the navigation has finished.
- The fallback is never written into the URL by itself: while nobody calls `.set`, the address stays clean.

## Parameters

- `name` — the query key, such as `"tab"`.
- `fallback` — the value to read when the key is absent. Default `""`.

## Returns

A function `() => string` with an extra method `set(v: string | null): Promise<void>`.

## Example

```tsx
import { queryParam } from "march/router";

export default function Billing() {
  // /billing?tab=invoices  → "invoices"; no ?tab → "plan"
  const tab = queryParam("tab", "plan");
  return (
    <div>
      <button on:click={() => tab.set("invoices")}>Invoices</button>
      <button on:click={() => tab.set(null)}>Reset</button>
      <p>Current tab: {tab()}</p>
    </div>
  );
}
```

## Common mistakes

- Expecting a number: the value is always a string. Convert it yourself (`Number(page())`) and give a string fallback.
- Expecting a back-button step for each change: `.set` replaces history. For a step per change call
  `setQuery({ tab: "x" }, { replace: false })`.
- Calling it before `createRouter()`: the router must exist first.
- Reading `tab()` once outside JSX or an effect and expecting it to update: read it where it is tracked.
