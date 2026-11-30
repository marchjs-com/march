`bootLoader` removes the static loading screen that `index.html` shows before your JavaScript has run. A March app's
`index.html` (the one `march gen` writes) contains `<div id="m-boot" class="m-boot" role="status" aria-label="Loading">`
with a spinner in it, so people see something while the bundle downloads. Once your app has rendered, that screen
must go: `bootLoader.done()` fades it out and then deletes it.

## When to use

Call it once, right after `render(...)` has put your app on the page. It is not a component and has nothing to do with
loading states inside the app: for those use **Loader**, **Skeleton** or **Spinner**. A prerendered page does not need
it: the prerenderer already removes `#m-boot` from the HTML it writes, and then `done()` simply returns `false`.

## Parameters

`bootLoader.done(options?)` takes one optional object:

- `id` — the id of the boot element. Default `"m-boot"`; change it only if your `index.html` uses another id.
- `fade` — milliseconds to wait before the element is removed. Default `250`, which matches the `.m-boot` opacity
  transition in the theme CSS. `0` removes it on the next tick.

## Returns

`true` when the element was found and is being removed; `false` when there is no such element (already removed, a
prerendered page, or no DOM, such as on a server). The call is safe to repeat.

## How it works

It adds the class `m-boot-done` (opacity goes to 0 and the element stops taking clicks), sets `aria-hidden="true"` so
screen readers stop reporting "Loading", and removes the element after `fade` milliseconds with a timer.

## Example

```tsx
import { render } from "march";
import { bootLoader } from "march/ui";
import { App } from "./app";

render(() => <App />, document.getElementById("app")!);
// the app is on the page: fade the static boot screen out and remove it
bootLoader.done();
```

## Common mistakes

- Calling it before `render`: the boot screen disappears and people see an empty page until the app is drawn.
- Calling it after the first `await` in an async start-up: the screen stays until then, which is usually what you want;
  but if the await can fail, call `done()` in a `finally` so an error page is not hidden behind the boot screen.
- Styling or removing `#m-boot` by hand: the theme already fades `.m-boot`; `done()` keeps both in step.
