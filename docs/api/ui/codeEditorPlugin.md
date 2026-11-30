`codeEditorPlugin(options?)` is the plugin that makes **code files open in March's `CodeEditor`** inside an `AppUI`. It
registers a file type for `.ts .tsx .js .jsx .css .html .json .sh` (and `.mts`, `.mjs`, `.htm`), so a panel that has a
`file` with such a path shows a full editor: colours, suggestions, an IDE's keys, folding, rename, copy, Ctrl+S.

## When to use

- You build an IDE-like app with `AppUI` and want editable code panels. Without a plugin, file panels show plain text.
- Combine it with `typeScriptPlugin` (errors, hover, definitions, formatting), `marchLanguagePlugin` (March names and
  imports) and `debuggerPlugin` (breakpoints in the gutter). The editor looks up their services by name and uses them if
  they are there; none is required.
- For a single editor outside a shell, use **CodeEditor** directly.

## How it works

The plugin has the id `march.code`. When a panel is drawn, it builds a `CodeEditor` for the file and wires services:

- **Suggestions.** The `"language"` service (marchLanguagePlugin) answers first. In places it does not own (after a dot,
  inside plain code), `typescript`'s completions (the whole JS / TS / DOM API) are added; without the TypeScript plugin
  your `complete` option is used. March snippets (`comp`, `sig`, `eff`...) are offered for scripts. Rows have source
  chips (File, March, TS, JS, All) and the chosen chip is remembered in localStorage.
- **Problems.** TypeScript's errors and warnings are underlined (red, amber) and counted under the code with the first
  one's line and text.
- **Hover, F12 (definition), F2 (rename), Shift+Alt+F (format), Shift+F12 (references), Ctrl+. (fixes), signature help,
  inlay hints:** all from the TypeScript service when it is active.
- **Gutter.** Line numbers (default on). If `debuggerPlugin` is active, script files also get breakpoint marks, the lit
  paused line, and a click on a number toggles a breakpoint.
- **Saving.** Ctrl+S calls `save(file)`; without it a short "Saved" toast is shown. With `formatOnSave` and/or
  `organizeOnSave` the file is first formatted / its imports sorted, as one change that Ctrl+Z reverts.
- Typing writes to `file.set(text)` and the editor is read-only when the file has no `set`. Undo history (500 steps) is
  kept per file in the browser session, and the text size (Ctrl + = / - / 0) is shared by all code files and remembered.

## Options

- `complete(path, ctx)`: suggestions when no language service is there.
- `save(file)`: Ctrl+S handler.
- `match`: a RegExp for the paths it opens (default: the extensions above).
- `problems(path, list, text)`: called when a file's problems change; `list` is empty when it has none or its editor
  closed. Feed an app's Problems panel with it.
- `openProblems(path)`: makes the problem count under the code a button.
- `goTo(path)`: reactive; return `{ from, to? }` (a new object each time) to put the caret there, for example a problem
  picked from a list.
- `formatOnSave`, `organizeOnSave` (both default `false`).
- `snippets`: the snippets offered while typing (default: `MARCH_SNIPPETS`; `[]`: none).
- `inlays` (default on): `false` turns inlay hints off.
- `lineNumbers` (default `true`): `false` hides them (a debugger's gutter still shows them).

## Example

```tsx
import { AppUI, codeEditorPlugin, typeScriptPlugin, marchLanguagePlugin } from "march/ui";
import { toast } from "march/ui";

function Ide() {
  let $files = { "main.tsx": "export const x = 1;\n" } as Record<string, string>;
  const panel = (path: string) => ({
    id: path, title: path,
    file: { path, text: () => $files[path] ?? "", set: (t: string) => { $files = { ...$files, [path]: t }; } },
  });
  return <AppUI panels={[panel("main.tsx")]} persist="ide" plugins={[
    typeScriptPlugin({ worker: "/ts-worker.js", typescript: "/typescript.js", lib: "/lib/" }),
    marchLanguagePlugin({ catalog: () => fetch("/api/index.json").then((r) => r.json()) }),
    codeEditorPlugin({
      formatOnSave: true,
      save: (file) => { toast(`Saved ${file.path}`); },
      problems: (path, list) => console.log(path, list.length, "problems"),
    }),
  ]} />;
}
```

## Common mistakes

- Expecting colours and TypeScript features without the `typeScriptPlugin`: it adds errors, hover and definitions; the
  editor alone gives colouring and basic editing.
- Calling it with a panel that has `content` instead of `file`: only file panels are drawn by file types.
- Setting `save` and expecting the toast too: `save` replaces the default "Saved" note.
- Expecting the problem count under the code to be fixed text: it follows the page language ("2 errors, 1 warning" in
  English, "2 hata, 1 uyarı" in Turkish), like the "File" source chip.
