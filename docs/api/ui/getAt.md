`getAt(root, path)` reads the value that sits at a path inside a JSON value: `getAt(config, ["servers", 1, "host"])` is
`config.servers[1].host`, without the risk of crashing when `servers` is missing. A path is an array of object keys and
array indexes. It never throws: if any step leads nowhere it returns `undefined`.

## When to use

- You hold a path (from a row of `TreeEditor`, from an error of `validateJson`, built from user input) and need the value
  it points to.
- Reading a deep value where parts may be missing, in code that has no optional-chaining syntax available for a dynamic
  path.
- To write at a path use `updateAt`; to remove one `removeAt`.

## Parameters

- `root` — the JSON value to read from (any value).
- `p` — a `JsonPath`, an array of strings and numbers. The empty array returns `root` itself.

## Returns

The value, or `undefined` when a step does not exist or goes through something that is not an object or array (`null`,
a number, a string). A key that exists with the value `undefined` cannot be told apart from a missing one.

## Example

```ts
import { getAt } from "march/ui";

const config = { servers: [{ host: "a.example" }, { host: "b.example" }], debug: false };

getAt(config, ["servers", 1, "host"]); // "b.example"
getAt(config, ["servers", 5, "host"]); // undefined
getAt(config, ["debug", "x"]);         // undefined: false is not a container
getAt(config, []);                     // the whole config
```

## Common mistakes

- Passing a dotted string (`"servers.1.host"`): a path is an array, `["servers", 1, "host"]`. TypeScript rejects a string
  there, and at runtime a non-array path gives `undefined` rather than an error, which looks like a missing value.
- Expecting characters of a string: a string is not walked (`getAt("abc", [0])` is `undefined`).
- Treating `undefined` as "the key does not exist": `{ a: undefined }` gives the same answer.
