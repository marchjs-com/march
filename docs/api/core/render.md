`render(fn, container)` starts a March app: it calls `fn` **once**, puts what it returns into `container`, and gives you
back a function that removes everything again. It is the one line that connects March to a page, usually in `main.jsx`.
The same function mounts a small widget into an existing page, a preview inside a shadow root, or a component in a test.

## When to use

- The entry point of an app: `render(() => <App />, document.getElementById("app"))`.
- Mounting March into one corner of an existing server-rendered page.
- Tests and previews: mount, assert, then call the returned disposer.
- Showing something above the page (dialog, toast): `<Portal>` or `openLayer`, not a second `render`.
- Swapping what is in a spot while the app runs: `<If>` / `<Switch>`; `render` is for the outermost mount.

## How it works

1. March checks the arguments (development builds only): `container` must be a DOM element, document fragment or shadow root,
   `fn` a function. Otherwise it throws a `TypeError` with a clear message.
2. Two comment nodes (`<!--march-->` and `<!--/march-->`) are appended to the container to mark the mounted range. Existing
   children of the container are **not** removed; `render` appends after them.
3. A new reactive **root** is created (`createRoot`, child of the current owner when there is one) and `fn()` runs inside it
   once. Its return value (nodes, text, arrays, live functions) is inserted before the end marker. From then on only
   bindings run: nothing calls `fn` again.
4. If the container is in a document, a delegated event listener root is set up there so `onClick`-style handlers work.
   A detached container or a shadow root handles events on the elements themselves.

The return value is the **disposer**. Calling it disposes the whole tree (every cleanup, effect and listener runs), removes
the nodes between the markers (elements with a leave transition finish it first) and removes the markers. Calling it
twice is harmless.

## Parameters

- `fn` (`() => unknown`): returns what to show: JSX, a node, text, an array of those. It runs once, in a root, so
  `onCleanup`, `provide` and queries inside it belong to the mounted tree.
- `container` (`Element | DocumentFragment | ShadowRoot`): where to mount. A `null` or `undefined` (for example
  `getElementById` found nothing) throws in development.

## Returns

`() => void`: unmount and clean up.

## Example

```tsx
import { render } from "march";
import { Button } from "march/ui";

function App() {
  let $count = 0;
  return <main>
    <h1>Counter</h1>
    <Button variant="primary" on:click={() => { $count++; }}>Clicked {$count} times</Button>
  </main>;
}

const stop = render(() => <App />, document.getElementById("app"));

// later, for example when a host page removes the widget
stop();
```

## Common mistakes

- Passing the element instead of a function (`render(<App />, el)`): `fn` must be `() => <App />`, otherwise the component
  is created before the root exists and nothing owns it.
- Mounting twice into the same container: both trees stay; keep the disposer of the first and call it before mounting
  again.
- Expecting `render` to clear the container: static content (a "Loading…" placeholder) stays; remove it yourself or put
  it in a node that your app replaces.
- Forgetting the disposer in tests: effects and listeners keep running into the next test.
