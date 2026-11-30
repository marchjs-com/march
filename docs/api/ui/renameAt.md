`renameAt(root, path, to)` renames an object key inside a JSON value and returns the new value. The renamed key keeps its
position among its siblings, which matters when the order of keys is visible (a config file, a form definition).
It does not modify its input. `TreeEditor` calls it when you double-click a key and type another name.

## When to use

- Renaming a field of an object in a JSON signal, keeping the layout of the object stable.
- Building your own key editor. Check for a clash first (see below); `TreeEditor` does this and flashes the row.
- Not for array items (they have indexes, not names) and not for changing a value (`updateAt`).

## Parameters

- `root` — the JSON value (not modified).
- `p` — the path of the key to rename; its last step is the old key, the steps before it lead to the object that holds it.
- `to` — the new key.

## Returns

A new root whose parent object is rebuilt with the key replaced in the same place; the value is untouched.

## Example

```tsx
import { renameAt } from "march/ui";

let $form = { title: "Hi", body: "…", tags: [] as string[] };

$form = renameAt($form, ["title"], "heading") as typeof $form;
// { heading: "Hi", body: "…", tags: [] }: still first

const exists = (obj: object, key: string) => key in obj;
if (!exists($form, "body2")) $form = renameAt($form, ["body"], "body2") as typeof $form;
```

## Common mistakes

- Renaming to a key that already exists: two entries now want the same key, and the later one wins, so a value is
  silently lost. Test `to in parent` before calling.
- Using it on an array item: the array becomes an object with string keys. Rename only object keys.
- Renaming to the same name or an empty name: it is not validated; guard in your own code (`TreeEditor` ignores both).
