`encodeTree` turns a list of folder entries into the bytes of a git tree object. A tree is git's folder listing: for
each entry a mode, a name and the id of the file (blob) or sub-folder (tree) it points to. You need this when you
build repository content yourself (importing a project, writing a test fixture, a tool that makes commits without a
working folder).

## When to use

- Building trees by hand with `repo.writeObject("tree", encodeTree(entries))`: **encodeTree**.
- Committing what is in the working folder: use `repo.add` and `repo.commit`; they build the trees for you.
- Reading a tree back: **decodeTree**.

## How it works

Each entry is written as `"<mode> <name>\0"` followed by the 20 raw bytes of its id (the hex `oid` is converted). Before
writing, the entries are sorted the way git sorts them: by name as bytes, with directories compared as if their name
ended with `/`. That ordering matters: git rejects, or hashes differently, a tree in the wrong order, so a tree from
`encodeTree` gets the same id as the same folder committed with desktop git. The input array is not changed.

## Parameters

- `entries: TreeEntry[]`: `{ mode, name, oid }` for each child:
  - `mode`: a string without leading zeros: `"100644"` file, `"100755"` executable, `"120000"` symlink, `"160000"`
    submodule, `"40000"` directory (note: five digits).
  - `name`: one path segment, no `/`.
  - `oid`: the 40-character hex id of the blob or tree.

## Returns

`Uint8Array`: the tree object's content. Hash it with `hashObject("tree", bytes)` or store it with `repo.writeObject`.

## Example

```ts
import { encodeTree, hashObject } from "march/git";

const blobOid = await repo.writeObject("blob", new TextEncoder().encode("# Hello\n"));

const src = encodeTree([{ mode: "100644", name: "README.md", oid: blobOid }]);
const srcOid = await repo.writeObject("tree", src);

// A root tree holding the folder "src" and the same file
const rootOid = await repo.writeObject("tree", encodeTree([
  { mode: "40000", name: "src", oid: srcOid },
  { mode: "100644", name: "README.md", oid: blobOid },
]));
console.log(await hashObject("tree", encodeTree([])));   // the empty tree's id
```

## Common mistakes

- Writing the directory mode as `"040000"`. Git's tree format uses `"40000"`; with the leading zero the id will not match git's.
- Putting a path like `"src/a.ts"` in `name`. Make one tree per folder.
- Referencing an oid whose object you never wrote: the tree encodes, but the repository is broken.
