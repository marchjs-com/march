`disposeA11y()` shuts the accessibility manager down and takes its effect off the page. The manager keeps the user's
accessibility choices (text size, contrast, underlined links, text spacing, strong focus ring, reduced motion) and
applies them to `<html>`. `disposeA11y()` returns nothing; it undoes that application and forgets the instance.

## When to use

- Test clean-up: `afterEach(() => disposeA11y())`, so one test's `fontScale` or `data-m-a11y-*` attributes do not leak.
- Tearing down an app that was mounted into a page that lives on (a widget, a micro-frontend).
- Changing the manager's options: **configureA11y** already disposes for you; you rarely call this yourself.
- Resetting the user's saved choices: use `a11y.reset()`, which also clears the stored value.

## How it works

It calls `manager.dispose()`. When an instance is alive it removes the cross-tab `storage` listener and applies the
**default** preferences, which removes the `data-m-a11y-*` attributes from `<html>`, restores the root font size that
was there before March changed it, and clears the motion override. The saved record in `localStorage` (`m.a11y`) stays,
so the user's choices come back the next time `a11y` is used: the next call creates a new instance, reads them and
applies them again. Calling it with no live instance does nothing.

## Example

```ts
import { a11y, disposeA11y } from "march/managers";

a11y.set({ fontScale: 1.25, contrast: true });   // <html> gets data-m-a11y-contrast, font-size 125%

disposeA11y();                                   // page looks default again, choices are still stored

a11y.prefs();                                    // new instance: reads the stored choices, applies them again
```

## Common mistakes

- Using it to "turn accessibility settings off" for the user: it only pauses them until the next use. Use `a11y.reset()`.
- Calling it from a component's cleanup: the manager is app-wide, other parts of the page still rely on it.
