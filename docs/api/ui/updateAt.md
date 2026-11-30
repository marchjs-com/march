`updateAt(root, path, fn)` returns a new JSON value in which the entry at `path` has been replaced by `fn(oldValue)`.
Nothing is changed in place: only the objects and arrays on the way down to that entry are copied, everything else is
shared with the old value. This is the immutable update that signals and `TreeEditor` need: assign the result back
(`$config = updateAt(...)`) and the change is noticed, while an earlier copy stays valid for undo. All other helpers
(`removeAt`, `renameAt`, `insertAfter`) are built on it.

## When to use

- You change one deep value of a JSON signal without cloning the whole thing or mutating it.
- You need undo: keep the old root, the new one differs only along the path.
- To read use `getAt`; to remove, rename or insert, use the dedicated helpers.

## Parameters

- `root` — the JSON value to start from. It is not modified.
- `p` — a `JsonPath` (keys and indexes). With an empty path the result is `fn(root)`.
- `fn` — receives the current value at the path (`undefined` if it does not exist yet) and returns the new one.

## Returns

A new root. Containers along the path are shallow copies (arrays stay arrays, objects stay objects); siblings keep their
identity, so `===` comparisons and memoised views on them still hold.

## Example

```tsx
import { updateAt, getAt } from "march/ui";

let $config = { servers: [{ host: "a.example", port: 80 }], debug: false };

function bumpPort() {
  // only $config, servers and servers[0] are new objects
  $config = updateAt($config, ["servers", 0, "port"], (old) => (old as number) + 1) as typeof $config;
}

getAt($config, ["servers", 0, "port"]); // 81
updateAt({}, ["a", "b"], () => 1);      // { a: { b: 1 } }: missing steps become objects
```

## Common mistakes

- Ignoring the return value: the original is never changed, so `updateAt(config, …)` alone does nothing.
- Writing into a missing array step: a path through something that does not exist creates an object (`{}`), even if
  the next key is a number; create the array yourself first.
- Passing a function result that mutates `old` and returns it: the copy-on-write guarantee is gone.
