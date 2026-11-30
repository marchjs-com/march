`disposeScroll()` shuts the scroll manager down: it removes the `scroll` and `resize` listeners that track the page
position, releases any scroll lock that is still held, and stops every scrollspy. The manager is not gone for good: the
next call to `scroll()` builds a fresh instance with the same configuration.

## When to use

- In tests: call it in `afterEach` so one test's lock or listeners cannot leak into the next.
- When an app section, a micro-frontend or an embedded widget that used the manager is torn down and you want the page
  back exactly as it was (scrolling enabled, no leftover listeners).
- Not to change options: `configureScroll({ offset: 80 })` already disposes a live instance for you, and the next use
  picks up the new config. Not to release a single lock either: call the function that `scroll().lock()` returned.

## How it works

Every March manager is a lazily created singleton made by `defineManager`. `disposeScroll` is that manager's
`dispose()`: if an instance exists it runs the instance's own cleanup, forgets it, emits `scroll:dispose` on the
`managers` channel and bumps an internal version signal. Bindings that read through `scroll()` (for example
`scroll().y()` inside a component) track that version, so they re-run and attach to the new instance by themselves.

What the scroll cleanup does: it removes the listeners behind `x()`, `y()`, `direction()` and `progress()`; it stops the
`spy()` listeners; and if `lock()` was active it restores `overflow` and `padding-inline-end` on `<html>` and resets the
lock count to 0. Positions saved with `save()` stay in `sessionStorage`, so the next instance can `restore()` them.

If no instance was ever created, calling it does nothing.

## Returns

`void`.

## Example

```ts
import { scroll, disposeScroll } from "march/managers";

afterEach(() => {
  // reset: no lock, no listeners, the next test gets a clean manager
  disposeScroll();
});

test("a dialog locks the page", () => {
  const release = scroll().lock();
  expect(scroll().locked()).toBe(true);
  release();
});
```

## Common mistakes

- Keeping `const s = scroll()` in a long-lived variable and using it after `disposeScroll()`. The old object is dead
  (its listeners are gone); call `scroll()` again to get the live one.
- Expecting the saved positions to disappear. They live in `sessionStorage` under the `storageKey` option; remove them
  there if you need to forget them.
