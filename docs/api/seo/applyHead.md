`applyHead()` writes a list of head tags (from `resolveHead`) into `document.head`. It is the DOM half of March's head
management: `installSeo` and `useHead` call it every time the merged head changes.

## When to use

In an app you do not call it; use `installSeo` / `useHead`. Call it yourself only when you resolve tags with
`resolveHead` and want to apply them to a document (your own head manager, a test, an iframe's document).

## How it works

It does not rebuild the head. For each tag it looks for an existing element with the same key (`tagKey`) in
`<head>`: a tag from the static HTML or one written at build time (marked `data-m-head`). If found, its attributes are
updated in place; if not, an element is created with `createElement` and marked `data-m-head`. No `innerHTML` is used.

- It remembers what it changed. When a tag is no longer wanted, a tag it **created** is removed, and a tag that was in
  the static HTML gets its original attributes back. The title is restored to the previous `document.title`.
- JSON-LD scripts are replaced, never edited: a fresh `<script type="application/ld+json">` with a new text node.
  Build-time JSON-LD blocks that nothing claims any more are removed.
- `lang` sets `<html lang>`; the original value is remembered and restored when `lang` is no longer given.

## Parameters

- `tags` — the `Tag[]` from `resolveHead`.
- `options` — `{ lang?, scripts? }`. `lang` is the `<html lang>` value. `scripts: false` leaves JSON-LD alone: it is
  neither written nor removed (use it under Trusted Types, or to keep the blocks from the build).
- `doc` — the `Document` to write to. Default `document`. It does nothing when there is no document (server).

## Returns

Nothing (`void`).

## Example

```ts
import { resolveHead, applyHead } from "march/seo";

const tags = resolveHead([{ title: "Settings", description: "Account settings.", robots: "noindex" }]);
applyHead(tags, { lang: "en" });          // document.title and the meta tags are updated
applyHead(resolveHead([{ title: "Home" }])); // description and robots are removed/restored, title changes
```

## Common mistakes

- Calling it twice from two places: its bookkeeping is global to the page, so two writers undo each other's tags.
- Expecting it to remove tags it did not create or take over: unrelated head tags are untouched.
