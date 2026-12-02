# SourceEditor

A full code editor: the March code engine (syntax trees for JS/TS, JSON, CSS, HTML, Markdown and Python, TextMate
grammars, folding, completion with snippets, value editors for colours / dates / units, find and replace, minimap,
sticky scroll, multi-cursor and box selection, Vim / Emacs keys, a language server client, diff and merge views) as
one component. Its colours follow the March theme, dark mode and the accent; it follows reduced motion, the page's
language, `readonly` and `disabled`. The engine is a chunk of its own, loaded when the editor first comes into view;
a Skeleton keeps its place until then.

```tsx
<SourceEditor bind:value={$code} language="typescript" height="24rem" options={{ minimap: false, wrap: false }} />
```

`SourceEditor` replaces `CodeEditor` step by step: CodeEditor stays for the small, single-snippet cases its own props
cover (see "Not yet" below).

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` / `bind:value` | string / signal / accessor | `""` | the text |
| `onChange` | `(text) => void` | — | every edit |
| `language` | string | `"javascript"` | `javascript`, `typescript`, `json`, `css`, `html`, `markdown`, `python`, `text`… (the engine's `languageNames()`) |
| `height` | CSS length | `"20rem"` | height of the editor |
| `options` | `Partial<SourceEditorOptions>` / accessor | — | every other engine option, live: a changed key is passed to the running editor (`setOption`) |
| `theme` | `{ "--ce-…": colour }` / accessor | — | own colours over the theme's (the engine's `setTheme`) |
| `motion` | `full` `subtle` `none` / `false` | `full` | the engine's animations; reduced motion always means `none` |
| `label` | string / accessor | "Code editor" | accessible name of the text area |
| `onSave` | `(text) => void` | — | Ctrl+S (⌘S), and the engine's autosave after a pause in typing (`options.autosave`, ms; 0 = off) |
| `onReady` | `(editor) => void` | — | once, with the running engine and its whole API |
| `eager` | boolean | `false` | load the engine at once instead of when the editor comes into view |
| `readonly`, `disabled` | boolean | `false` | both make the text read-only; `disabled` also dims the frame |
| `onFocus`, `onBlur` | `(e) => void` | — | focus came / left |
| `class` | class value | — | on the frame (`m-source-editor`) |
| `m:color` | color token | accent | Common prop (march/props): the caret, the selection and the engine's accent follow it. |

The engine's options (`SourceEditorOptions`), a few of the many: `wrap`, `lineNumbers` (`on` `relative` `off`),
`tabSize`, `insertSpaces`, `fontSize`, `lineHeight`, `folding`, `minimap`, `stickyScroll`, `bracketColors`,
`indentGuides`, `renderWhitespace`, `completion`, `snippets`, `emmet`, `valueEditors`, `colorSwatches`,
`keymapMode` (`default` `vim` `emacs`), `caretStyle`, `caretBlink`, `renderer` (`dom` `canvas` `webgl`),
`statusBar`, `focusMode`, `zenMode`, `direction`, `rulers`, `completionSources`, `lintSources`,
`inlineSuggestProviders`, `aiProvider`. Every option and its default: `DEFAULT_OPTIONS` of the engine
(`src/vendor/code-engine/src/editor.ts`).

```tsx
<SourceEditor bind:value={$css} language="css" options={{ keymapMode: "vim", lineNumbers: "relative" }}
  theme={{ "--ce-keyword": "#c026d3" }} onSave={(text) => save(text)}
  onReady={(ed) => ed.on("selection", () => console.log(ed.getSelection()))} />
```

## Theme

`source-editor.css` gives each of the engine's `--ce-*` variables a March token: the surface and text colours, the
accent for the caret, selection and focus, the soft colours for matches, and the same syntax colours as CodeView
(`--m-special-text` keywords, `--m-success-text` strings, …). A theme switch or `m:color` changes the editor with no
script. `theme` (or `onReady` → `editor.setTheme(vars)`, `importVsCodeTheme`) sets variables on the editor itself and
wins. The page's `--m-*` tokens are also offered as completions after `var(--` in CSS (the engine's `themeTokens`;
pass `options.themeTokens` to offer others).

## The engine

The engine's sources live in `src/vendor/code-engine/` (TypeScript, its own strict tsconfig, no dependencies), synced
from its upstream with `node tools/code-engine/sync.mjs <path>`; `src/vendor/code-engine/manifest.json` says where
from and when, and which March patches were applied (CSP: adopted stylesheets instead of `<style>` elements; Trusted
Types: DOM calls instead of `innerHTML`). The component reaches it only through `#code-engine/*` (package.json
`imports`: the engine's declarations for types, its sources for the build), so March's own stricter compiler flags do
not apply to it, and its `test/code-engine.test.js` checks it with its own.

## Not yet (CodeEditor still has these)

`complete(ctx)` / `jsxCompleter` in CodeEditor's shape (the engine takes `completionSources`), `marks` as a prop,
the foot line (`message`, `status`, `onMessage`, copy and shortcuts buttons), `goTo`, `keys`, `describe` /
`signature` callbacks without a language server, `suggest="ghost"` with `listOn` / `listAfter`, `sources` chips,
`multiline={false}`, and the debugger props (`lineMarks`, `activeLine`, `onGutter`) AppUI uses.

## Accessibility

The text area is the engine's own focusable input with `aria-label` (`label`), `aria-multiline` and an
`aria-live` region for what the caret is on; screen reader mode (`options.screenReaderMode`) reads whole lines, and
the engine's keyboard help lists every key. F6 moves between the editor and its panels. The loading Skeleton is a
`status` with "Loading the code editor".

## Composed of

EditorFrame (border, focus ring, readonly / disabled look) and Skeleton (the place holder while the engine loads).
