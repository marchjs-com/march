`_resetSeo()` puts the SEO module back to its start-up state. It is a test helper (the underscore says so): app code
never calls it.

## When to use

- In a test's cleanup, so `installSeo` options, `useHead` entries and the route's head from one test do not leak into
  the next.
- Not in an app. To stop a component's head, let the component unmount (or call the function `useHead` returned).

## How it works

It clears the shared state of the module: the stored options (`installSeo`), every `useHead` entry, the current route's
head, and it removes the router's head handler (`setHeadHandler(null)`). Then it bumps the version signal so the merge
effect, if it is already running, re-runs and writes an empty head. It does not stop that effect and it does not call
`_resetHead()`: tags already written to `document.head` and `applyHead`'s bookkeeping are not cleared, so in a DOM test
call both and empty the document.

## Parameters

None.

## Returns

Nothing (`void`).

## Example

```ts
import { afterEach, test, expect } from "vitest";
import { installSeo, useHead, headTags, _resetSeo, _resetHead } from "march/seo";

afterEach(() => {
  _resetSeo();
  _resetHead();
  document.head.innerHTML = "";
});

test("useHead adds a title", () => {
  installSeo({ titleTemplate: "%s · Shop" });
  useHead({ title: "Cart" });
  expect(headTags().find((t) => t.key === "title")).toMatchObject({ text: "Cart · Shop" });
});
```

## Common mistakes

- Expecting it to clear `document.head`: it resets March's state, not the document.
- Calling it in the middle of an app run: the route stops reporting its head until the next navigation.
