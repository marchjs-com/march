`marchLanguagePlugin({ catalog })` teaches the code editor of an `AppUI` **what March exports**, without a compiler. It
suggests component and function names, writes the import line for you, completes subpaths in `from "..."` and shows each
export's kind and one-line summary. It provides the `"language"` service that `codeEditorPlugin` asks first.

## When to use

- Your IDE or playground lets people write March code and you want March-aware completion even when
  `typeScriptPlugin` is not loaded (it is much lighter: only a list of names).
- Together with `typeScriptPlugin`: this plugin answers March's names and imports first, TypeScript fills in the rest
  (members after a dot, the DOM API, local variables).

## How it works

The plugin has the id `march.language`. It needs a **catalog**: the shape of the API reference index
`{ subpaths: [{ subpath: "march/ui", items: [[name, kind, summary?], ...] }] }`. Give the object itself, or a function
that returns it (or a promise): it is fetched once, started right when the plugin activates so the first suggestion does
not wait, and then kept.

Suggestions depend on where the caret is:

- After `from "` (or `'`): the subpaths, with their export counts. Picking one closes the quote if needed.
- Inside `import { Bu|`: the names of the subpath written after `from` on that line, or every export when none is
  there.
- After `import Bu|`: every export; picking one writes the **whole import** (`{ Button } from "march/ui"`).
- In JSX after `<`: components only. A component not yet imported shows `+ import` and picking it also adds its import
  at the top of the file.
- Elsewhere (after at least one letter, or Ctrl+Space): the March names this file already imports first, then every other
  export with `+ import`.

Each row carries a definition card (kind, `import { X } from "sub"`, summary). Names starting with `_` are hidden. An
export that lives in several subpaths is listed once, from the first in this order: `march`, `march/ui`, then shorter
paths before longer ones. At most `limit` rows are returned.

The plugin only talks to the editor through the `"language"` service (`complete(path, ctx)`); it adds no panel and no
command.

## Options

- `catalog` (required): a `MarchCatalog` or `() => MarchCatalog | Promise<MarchCatalog>`.
- `limit` (default `60`): the most rows a list returns.

## Example

```tsx
import { AppUI, codeEditorPlugin, marchLanguagePlugin } from "march/ui";

// The catalog is the same JSON the API reference page uses.
function Playground() {
  return <AppUI panels={[{ id: "app", title: "app.tsx",
      file: { path: "app.tsx", text: () => "import { } from \"march/ui\";\n" } }]}
    plugins={[
      marchLanguagePlugin({ catalog: () => fetch("/data/api/index.json").then((r) => r.json()), limit: 40 }),
      codeEditorPlugin(),
    ]} />;
}
```

## Common mistakes

- A catalog fetch that fails: suggestions from March stay empty and nothing is shown; the error is swallowed. Check the
  URL and the network tab.
- Passing an object that is not shaped like `{ subpaths: [...] }`: the items are read as `[name, kind, summary]`
  arrays, not objects.
- Expecting suggestions for your own project's files: the plugin knows only the catalog you give it.
