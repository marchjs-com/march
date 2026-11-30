`_resetHead()` makes `applyHead` forget what it has written. It is a test helper: the leading underscore marks it as not
part of the public API.

## When to use

- Between tests that call `applyHead` against a fresh `document` (a new jsdom or happy-dom page), so that the previous
  test's bookkeeping does not leak into the next one.
- Never in app code. To remove tags, change the head inputs; do not reset.

## How it works

`applyHead` keeps two module-level records: the map of tags it created or took over (by key), and the original
`<html lang>` value. `_resetHead()` clears both. It does **not** touch the document: elements already in `<head>` stay
where they are, so reset the document yourself (or replace it) as well. After a reset, `applyHead` treats a tag in the
document as one it has never seen.

## Parameters

None.

## Returns

Nothing (`void`).

## Example

```ts
import { afterEach } from "vitest";
import { _resetHead, applyHead, resolveHead } from "march/seo";

afterEach(() => {
  _resetHead();                       // forget the bookkeeping
  document.head.innerHTML = "";       // and empty the document yourself
  document.documentElement.removeAttribute("lang");
});

// In a test: applyHead(resolveHead([{ title: "Hi" }]), { lang: "en" });
```

## Common mistakes

- Resetting without cleaning the document: old tags remain and are adopted as static HTML by the next `applyHead`.
- Using it to "refresh" the head in an app: use `useHead` / the route head; for a full reset in tests use `_resetSeo`.
