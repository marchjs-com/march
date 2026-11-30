`context(defaultValue?)` creates a context: a channel that passes a value down the component tree without handing it
through every component's props. A component high up *provides* a value; any component below it *reads* the nearest one.
It is what you reach for to share a theme, the current user, a router or a store with a whole subtree.

## The problem it solves

Passing a value through props works until it has to cross five components that do not care about it. Each must accept and
forward it ("prop drilling"). A context skips the middle: the value is stored on an owner (the component that provides
it), and a reader walks up the owner chain until it finds it.

## When to use

- Something many descendants need and few ancestors produce: theme, language, current user, a store, the router: **context**.
- One or two levels: plain props are clearer.
- Global state that is not tied to a place in the tree: a module-level `signal` is simpler.

## How it works

`context(defaultValue)` returns an object `Ctx` with a unique `id`, the `defaultValue`, and a `Provider` component. There
are two ways to provide and one to read:

- **JSX:** `<Ctx.Provider value={x}>children</Ctx.Provider>` provides `x` for everything inside. If `children` is a
  function with no parameters it is called there, so the children are created after the value is provided.
- **Code:** `provide(Ctx, x)` stores `x` on the current owner (a component body, `createRoot`, an effect). It affects
  only what is created after the call, below that owner. It throws a development error outside any owner.
- **Read:** `useContext(Ctx)` walks from the current owner up through its parents and returns the first value provided
  for `Ctx`, or `defaultValue` if none.

Read in a component's body, not inside a later callback: `useContext` needs the owner that is active while the component
runs. If you need the value later (an event handler, a timer), read it at the top and keep it in a variable.

The value is not reactive by itself. To make it live, provide a signal (or an object with signals) and read it where
needed.

## Parameters

- `defaultValue` — the value `useContext` returns when nothing is provided above. Omit it when a missing provider is a
  bug (you then get `undefined`).

## Returns

A `Context<T>` with `Provider`, `id` and `defaultValue`.

## Example

```tsx
import { context, useContext, signal } from "march";

// A theme that is a signal, so consumers update when it changes
const ThemeContext = context(signal<"light" | "dark">("light"));

export function App() {
  const theme = signal<"light" | "dark">("dark");
  return (
    <ThemeContext.Provider value={theme}>
      <Page />
    </ThemeContext.Provider>
  );
}

function Page() {
  const theme = useContext(ThemeContext); // the nearest provider's signal
  return <main class={`page-${theme()}`}>Hello</main>;
}
```

## Common mistakes

- Calling `useContext` in an event handler or after an `await`: there is no owner then. Read it when the component runs.
- Providing a plain value and expecting readers to update when you change it later: provide a signal.
- Creating the context inside a component: create it once at module level, so providers and readers share one `id`.
