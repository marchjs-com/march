`headTags()` returns the tags March wrote to `<head>` most recently. It is reactive: read it inside an effect or a
binding and it updates whenever the merged head changes. It exists for tools that show the head: a preview of the
search result, a "SEO panel" in a dev overlay, a test that checks what a route produced.

## When to use

- Showing or testing the current head, without reading the DOM.
- To change the head, use `useHead` or a route's `head`, not this.

## How it works

`installSeo` and `useHead` run one effect that merges defaults, the route's head and the components' heads and then
writes the result with `applyHead`. After each write the same list is stored in a signal, and `headTags()` reads that
signal. So it holds the tags of the last merge: title, meta, link and JSON-LD scripts. With `jsonLd: false` in the
`installSeo` options the script tags are filtered out before they are stored, so they are absent here too. Before any
`installSeo` / `useHead` call it is an empty array.

## Parameters

None.

## Returns

A `Tag[]` (the same shape as `resolveHead` returns). It is a snapshot: the array is replaced, not changed in place.

## Example

```tsx
import { headTags, useHead } from "march/seo";
import { For } from "march";

function HeadPreview() {
  useHead({ title: "Pricing", description: "Plans and prices." });
  return (
    <ul>
      {/* The list follows the head: it re-renders when a route or component changes it */}
      <For each={headTags()}>{(t) => <li>{t().key}</li>}</For>
    </ul>
  );
}
```

## Common mistakes

- Treating it as the document's head: tags that were in the static HTML and are not managed by March do not appear.
- Calling it before the first merge and expecting tags: it is `[]` until `installSeo` or `useHead` has run.
