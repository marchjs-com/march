`useLayout()` returns the API of the nearest `Layout` around the calling component, or `null` when there is none. With
it a page or any component inside the frame can talk to the frame: put a button into a page corner, replace the side
panel while it is shown, look up the `<main>` element, or start and stop page-wide features. Everything it adds is
tied to the calling component, so it disappears when that component goes away; you do not undo it by hand.

## When to use

- A page that needs its own filters in the aside, or its own button in a corner: `useLayout()` and `set` / `add`. If
  the page is a `Page`, its `layout` and `corners` props do the same without code.
- A component that needs the frame's elements (scroll `<main>`, measure the header): `region(name)`.
- A page that should run a feature only while it is shown (a reading bar on articles only): `use`, or Page's
  `features` prop; `disable` stops one the layout runs.
- Code that runs outside the component tree (a store, a router guard): there is no "nearest" layout there; pass what
  you need in from a component.

## How it works

March keeps context on the owner tree. `Layout` provides its API with `LayoutContext`; `useLayout()` walks up from the
current owner to find it. So it must be called while a component is being set up, not later inside an event handler,
a timer or after an `await` (there is no current owner then and it returns `null`). Keep the returned object and use
it later freely.

Each call that adds something registers its undo with the current owner (`onCleanup`), and also returns it, so you can
undo earlier.

## Returns

`LayoutApi | null`. The members:

- `add(region, node, order = 0)` — put a DOM node into a corner (`"top-start"`, `"top-end"`, `"bottom-start"`,
  `"bottom-end"`; made on demand, kept sorted by `order`, lower = nearer the edge) or append it to a slot (`"top"`,
  `"header"`, `"nav"`, `"aside"`, `"footer"`; `order` is ignored there). Returns `off()`. A slot the layout does not
  render is a no-op.
- `set(slot, content)` — show `content` in a slot instead of the layout's own, while the caller lives. Several
  callers stack: the newest wins, and removing any of them (in any order) shows the newest one left, else the
  layout's content. It also fills a slot the layout was not given at render (the frame classes follow). Returns
  `restore()`.
- `region(name)` — the element of a slot, a corner or `"main"`; `null` for a slot this layout does not render, and
  for `"main"` when the layout has no regions (there is no `<main>` then).
- `use(feature, options?)` — start a feature: a name of a registered one (`"readingProgress"`) with options, or a
  feature value. A feature with the same name already running is stopped first. Unknown names do nothing. Returns
  `off()`.
- `disable(name)` — stop a running feature (until it is used again). Returns `restore()`, which starts it again.
- `features()` — the names of the running features. It is reactive: reading it in an effect or JSX updates when
  features start or stop.
- `titleTemplate` — the layout's document title pattern (`"%s · Acme"`, default `"%s"`); Page writes its title
  through it.

## Example

```tsx
import { useLayout, Button } from "march/ui";
import { Filters } from "./filters";

function OrdersPage() {
  const layout = useLayout(); // during setup: the owner tree is known here
  let $compact = false;

  // While this page is shown, the aside holds its filters; the layout's own aside returns when it leaves.
  layout?.set("aside", <Filters />);
  // A page-specific action in the bottom-end corner, removed with the page.
  layout?.add("bottom-end", <Button variant="primary" on:click={() => newOrder()}>New order</Button>, 5);
  // A reading bar only while this page is shown: use() ties the feature to this component.
  layout?.use("readingProgress", { label: "List progress" });

  return <section>
    <Button pressed={$compact} on:click={() => { $compact = !$compact; layout?.region("main")?.scrollTo(0, 0); }}>
      Compact
    </Button>
    <p>Running features: {() => layout?.features().join(", ")}</p>
  </section>;
}

declare function newOrder(): void;
```

## Common mistakes

- Calling `useLayout()` inside a click handler or after `await`: it returns `null` there. Call it at the top of the
  component and keep the result.
- Passing JSX that is not a DOM node to `add` (a string, a list): `add` takes one `Node`; wrap text in an element.
- Expecting `disable(name)` to undo itself when the page leaves: it stops the layout's feature until you call the
  `restore()` it returns: `onCleanup(layout.disable("scrollToTop"))`. (Page's `features={{ name: false }}` does exactly
  this for you: the layout's feature is off while the page is shown.)
