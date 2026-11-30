`renameAt(root, path, to)` renames an object key inside a JSON value and returns the new value. The renamed key keeps its
position among its siblings, which matters when the order of keys is visible (a config file, a form definition).
It does not modify its input. `TreeEditor` calls it when you double-click a key and type another name.

## When to use

- Renaming a field of an object in a JSON signal, keeping the layout of the object stable.
- Building your own key editor. A key that is already taken changes nothing, so compare the result with the input to know it did not apply (`TreeEditor` does this and flashes the row).
- Not for array items (they have indexes, not names: the call changes nothing) and not for changing a value (`updateAt`).

## Parameters

- `root` — the JSON value (not modified).
- `p` — the path of the key to rename; its last step is the old key, the steps before it lead to the object that holds it.
- `to` — the new key.

## Returns

A new root whose parent object is rebuilt with the key replaced in the same place; the value is untouched. When `to` is
already a key of that object, or the parent is an array, nothing is renamed and the parent is returned as it was.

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

- Expecting a rename onto a key that already exists to replace it: the call leaves the object as it was, so no value is
  lost, but nothing changes either. Pick a free name (`freeKey`) or remove the other key first.
- Using it on an array item: arrays have indexes, not names, so the array is returned unchanged. Rename only object keys.
- Renaming to an empty name: it is not validated; guard in your own code (`TreeEditor` ignores it).
