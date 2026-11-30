`removeAt(root, path)` returns a copy of a JSON value without the entry at `path`. If the entry's parent is an object the
key disappears; if it is an array the element is cut out and the later elements move up by one index. Like `updateAt`
it never modifies its input, so you assign the result back to your signal. It is what the delete button and the Delete
key of `TreeEditor` call.

## When to use

- Deleting one key or list item inside a JSON signal.
- Paired with `renameAt` and `insertAfter` to build your own structure editor.
- Do not use it to empty the root: the empty path keeps the root (see below).

## Parameters

- `root` — the JSON value (not modified).
- `p` — the path of the entry to remove. It must have at least one step; the last step is the key or index to drop and the
  steps before it lead to its parent.

## Returns

A new root. Containers on the path are copied, others are shared. For an array parent the result is a new array without
that index (`filter`), so indexes after it shift down by one.

## Example

```tsx
import { removeAt } from "march/ui";

let $data = { tags: ["a", "b", "c"], meta: { draft: true, id: 7 } };

$data = removeAt($data, ["tags", 1]) as typeof $data;      // tags: ["a", "c"]
$data = removeAt($data, ["meta", "draft"]) as typeof $data; // meta: { id: 7 }

removeAt($data, ["nope", "x"]); // path does not exist: throws, check with getAt first
```

## Common mistakes

- Calling it with the empty path: there is no parent to remove from, so the root is returned as it is (the root is kept),
  not an empty document. Assign the new root yourself.
- Removing several array items one after another by their old indexes: after each removal the indexes shift. Remove from
  the highest index down.
- Removing under a missing parent: the helper does not check; test with `getAt` first (it throws when the parent is
  `undefined`).
