`_resetAppBase()` forgets the cached app root **and** any value set with `setAppBase()`, so the next call to
`appBase()`, `appBaseUrl()` or `appUrl()` detects the root from scratch. It exists for tests and for the rare case
where the document's `<base>` element changes after the root was already read.

## When to use

- **Tests:** call it in `beforeEach` / `afterEach` so one test's `setAppBase()` or fake `<base href>` does not leak into
  the next.
- A page script that rewrote `<base href>` on purpose and now needs March to pick up the new root.
- The leading underscore marks it as an internal helper: do not call it in normal app code. To change the root use
  `setAppBase(base)`; to go back to automatic detection use `setAppBase(null)`, which does the same for the custom value.

## How it works

It sets two module variables: the cached `URL` goes back to "not looked up yet" and the custom base goes back to `null`.
Nothing is read or computed at that moment; the work happens lazily at the next `appBaseUrl()` call. Things that already
copied the root (a router created earlier, a `URL` you stored) are not updated.

## Returns

`void`.

## Example

```ts
import { describe, it, expect, afterEach } from "vitest";
import { setAppBase, appBase, _resetAppBase } from "march/base";

describe("base path", () => {
  afterEach(() => _resetAppBase()); // keep tests independent

  it("honours a custom base", () => {
    setAppBase("/admin/");
    expect(appBase()).toBe("/admin");
  });
});
```

## Common mistakes

- Calling it in production code to "refresh" the base: it also drops your `setAppBase()` value.
- Expecting an existing router to follow: create the router again.
