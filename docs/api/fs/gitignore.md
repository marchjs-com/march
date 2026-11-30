`gitignore(text, base = "/")` turns the text of a `.gitignore` file into a yes/no function: `(path, isDir) => true` when
the path is ignored. Pass it to `walk` or `copy` as `ignore` to leave out `node_modules`, build output and other files
Git would not track.

## When to use

- Listing, copying, zipping (`toZip`) or searching a project without the ignored files.
- One `.gitignore` at the project root. With nested `.gitignore` files that can re-include things, use `ignoreRules`.
- A short list of your own patterns: `gitignore("node_modules/\ndist/\n*.log")`.

## How it works

The text is split into lines and parsed once; the returned function then only tests paths. Supported, as in Git:

- blank lines and `# comments` are skipped; trailing spaces are trimmed;
- `*` matches within one path part, `?` one character, `[abc]` / `[!abc]` a class, `**` any number of folders
  (`**/x`, `a/**/b`, `x/**`);
- a pattern without a `/` (`*.log`) matches at any depth; one with a `/` in it (`src/gen`) or a leading `/` is anchored
  to the `.gitignore`'s folder;
- a trailing `/` (`dist/`) matches folders only, so pass `isDir` as `true` for folders (`walk` does);
- `!pattern` negates: the last matching rule wins;
- `\#` and `\!` match a literal `#` or `!`.

A path **inside an ignored folder is ignored too**, and (as in Git) a `!` rule cannot bring it back. `path` may be
absolute or relative to `base`, the folder the `.gitignore` is in; paths outside `base` and `base` itself are never
ignored. The function does not read any file system.

## Parameters

- `text` — the content of a `.gitignore`.
- `base` — the folder that file lives in. Default `"/"`.

Returns an `IgnoreFn`: `(path: string, isDir?: boolean) => boolean`.

## Example

```ts
import { memoryFs, gitignore, readTextOr, walk } from "march/fs";

const fs = memoryFs({
  ".gitignore": "node_modules/\ndist/\n*.log\n!keep.log\n",
  "src/app.ts": "export {}",
  "dist/app.js": "",
  "debug.log": "",
  "keep.log": "",
});

const ignore = gitignore(await readTextOr(fs, "/.gitignore"));
ignore("/debug.log");        // true
ignore("/keep.log");         // false
ignore("/dist", true);       // true
ignore("/dist/app.js");      // true (inside an ignored folder)

for await (const f of walk(fs, "/", { ignore })) console.log(f.path); // /.gitignore, /keep.log, /src, /src/app.ts
```

## Common mistakes

- Forgetting `isDir` when you call it yourself: `dist/` does not match the path `/dist` without `isDir: true`.
- Expecting `!` to rescue a file inside an ignored folder; ignore the folder differently instead.
- Using it for nested `.gitignore` files: use `ignoreRules`.
