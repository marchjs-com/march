`provide(ctx, value)` makes `value` available to every component created **below** the current one, without passing
it through props. It is the write half of March's context: you create a context with `context(default)`, `provide` a
value into it, and children read it with `useContext(ctx)`. Typical content: the current theme, the signed-in user, a
router, a data client.

## When to use

- A value many nested components need (theme, locale, user, API client), where passing a prop through every level would
  be noise.
- In a component body or setup code, before the children are created.
- In JSX you will usually write `<MyCtx.Provider value={…}>…</MyCtx.Provider>`, which calls `provide` for you.
- Values only one or two levels apart: a normal prop is clearer.

## How it works

`provide` writes into the **current owner** (the component being created, an effect, a root). `useContext(ctx)` walks
up the owner chain and returns the first value it finds, so the nearest provider wins and an inner `provide` shadows an
outer one for its own subtree. Siblings and parents do not see it. Order matters: only components created *after* the
`provide` call read it, because they look it up when they are created. The value is stored as given: provide a signal
(or an object holding signals) if consumers should see changes; provide a plain value and they get that one value.
When the owner is disposed, the provided value goes with it. Outside any owner, development builds throw "provide()
needs a component or root".

## Parameters

- `ctx` (`{ id: symbol }`): the context created by `context()`.
- `value` (`T`): what to provide.

## Returns

Nothing (`void`).

## Example

```tsx
import { context, provide, useContext } from "march";

// default is used when nobody provided anything above
const ThemeCtx = context<"light" | "dark">("light");

function App() {
  // everything created below App sees "dark"; this is a snapshot of the value
  provide(ThemeCtx, "dark");
  return <Panel />;
}

function Panel() {
  const theme = useContext(ThemeCtx);
  return <div class={`panel panel-${theme}`}>Theme: {theme}</div>;
}
```

## Common mistakes

- Calling `provide` after creating the children: they already looked the value up and got the default.
- Providing a plain value and expecting consumers to update later: provide a signal (`provide(ThemeCtx, $theme)`) and
  read it with `()`.
- Calling it from an event handler or after an `await` with no owner: use `runWithOwner`, or provide earlier.
- Providing in a sibling and reading in another sibling: context only flows down the tree.
