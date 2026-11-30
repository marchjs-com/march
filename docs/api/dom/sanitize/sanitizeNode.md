`sanitizeNode()` copies a DOM tree that already exists through the same allowlist `parseHtml` uses, and returns the
clean copy as a `DocumentFragment`. Use it for nodes you did not build yourself: the content of a `contenteditable`
area after the user pasted or dragged something in, or a subtree handed to you by another library.

## When to use

- You have **nodes** (an editor's root, a dropped fragment) and need only the allowed parts: **`sanitizeNode(node)`**.
- You have an **HTML string**: **`parseHtml(html)`**.
- The original must be changed in place: replace its children with the returned fragment
  (`root.replaceChildren(sanitizeNode(root))`).

## How it works

It walks the children of `node` and builds a new tree; the original is not modified.

- Text nodes are copied; comments and other node types are skipped.
- Elements in the drop list (`script`, `style`, `iframe`, `svg`, `form`, `button`, `input`…) are skipped with their
  content.
- Elements not in the schema are unwrapped: their allowed children are kept.
- Allowed elements are recreated with only the attributes the schema lists, and `href` / `src` must pass `isSafeLink`
  (a link without a safe address becomes plain text). `class` on `code` must look like `language-…`; `data-task` must be
  `"x"` or `" "`.
- A mention chip (`span[data-mention]`) is recreated with `contenteditable="false"`, so the editor treats it as one
  unit.
- Tags are renamed as in the schema (`b` → `strong`…).

Unlike `parseHtml`, it does not read inline `style` to recover bold or italic: the nodes are expected to be
already-rendered DOM, and emphasis is read from elements. Whitespace is kept as it is.

## Parameters

- `node` — the root whose **children** are cleaned (the node itself is not copied).
- `schema` — a `SafeSchema`; default `RICH_SCHEMA`.

## Returns

A new `DocumentFragment`.

## Example

```ts
import { sanitizeNode, normalizeBlocks } from "march/dom/sanitize";

const editor = document.querySelector<HTMLElement>("[contenteditable]")!;
editor.addEventListener("drop", () => {
  // After the browser inserted whatever was dropped, clean the whole editor in one go
  queueMicrotask(() => {
    editor.replaceChildren(sanitizeNode(editor));
    normalizeBlocks(editor);
  });
});
```

## Common mistakes

- Sanitising with the node's `outerHTML` string and re-parsing: use this function, which works on nodes directly.
- Expecting the root element itself to be checked: only its children are copied; sanitise the parent if the root is
  untrusted.
- Forgetting that the live nodes were already in the page: if a script element was inserted and ran before you cleaned
  it, cleaning afterwards is too late; sanitise before inserting where you can.
