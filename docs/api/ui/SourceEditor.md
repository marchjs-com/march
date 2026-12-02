`SourceEditor` is a full code editor: the March code engine (syntax trees, folding, completion with snippets, value
editors for colours, dates and units, find and replace, a minimap, sticky scroll, multi-cursor and box selection, Vim
and Emacs keys, a language server client) wrapped as one March component. It takes its colours from the March theme,
follows dark mode, the accent, reduced motion and the page's language, and loads the engine as a chunk of its own the
first time the editor comes into view.

```tsx
import { SourceEditor } from "march/ui";

let $code = "export const answer = 42;\n";
<SourceEditor bind:value={$code} language="typescript" height="24rem"
  options={{ minimap: false, lineNumbers: "relative" }} onSave={(text) => save(text)} />
```

## When to use

- Source files people edit for real (an IDE panel, a config file, a playground, a query console): **SourceEditor**.
- One short snippet in a form with your own suggestion list and a foot line: **CodeEditor** (small, no extra chunk).
- Showing code that nobody edits: **CodeView** (coloured, copy button, no editor at all).
- A JSON value (not text): **JsonEditor**.

## How it works

- The component draws an EditorFrame (border, focus ring) and, until the engine is there, a Skeleton of the same
  height, so the page does not jump. The engine (about 220 KB gzip) is fetched once per page, when the first editor
  becomes visible (`eager` fetches it at once; `preloadSourceEditor()` starts it earlier, e.g. on hover).
- `value` / `bind:value` / `onChange` hold the text. An edit in the editor writes the value; a value set from outside
  replaces the text (the engine keeps its undo history).
- `language`, `readonly` / `disabled`, the label and the page's language are passed to the engine and follow their
  changes. Every other engine option goes in `options`: a key whose value changed is sent to the running editor with
  `setOption`, nothing is rebuilt.
- Colours: the stylesheet gives each engine variable (`--ce-bg`, `--ce-keyword`, …) a March token, so a theme switch,
  dark mode or `m:color` changes the editor with no script. `theme` sets engine variables on the editor itself and
  wins over the theme. The page's `--m-*` tokens are offered as completions after `var(--` in CSS.
- Motion: the engine's animations are `full`; `motion="subtle"` softens them, `motion={false}` (or the user's reduced
  motion setting) turns them off.
- `onReady(editor)` hands you the engine itself: commands, folds, diagnostics, `connectLsp`, `open(source)`, events.

## Props

- `value`, `bind:value`, `onChange` - the text (default `""`).
- `language` - `javascript` (default), `typescript`, `json`, `css`, `html`, `markdown`, `python`, `text`…
- `height` - a CSS length (default `"20rem"`).
- `options` - the engine's other options (`SourceEditorOptions`), live.
- `theme` - `{ "--ce-…": colour }` over the theme's colours.
- `motion` - `"full"` (default), `"subtle"`, `"none"` / `false`.
- `label` - accessible name (default "Code editor", translated).
- `onSave(text)` - Ctrl+S (⌘S); with `options.autosave` (ms) also after that pause in typing (off by default).
- `onReady(editor)` - once, with the running engine.
- `eager` - load the engine at once.
- `readonly`, `disabled`, `onFocus`, `onBlur`, `class`.

## Coming from CodeEditor

SourceEditor takes CodeEditor's props, so `<CodeEditor lang="tsx" …>` becomes `<SourceEditor language="tsx" …>`:

- The language callbacks (`complete`, `describe`, `signature`, `hover`, `definition`, `rename`, `format`, `fixes`,
  `references`, `inlays`) are answered by a small language server inside the page, so the engine draws them with its own
  UI: the suggestion list, signature help, hover cards, F12, the F2 rename box, the Ctrl+. bulb, the Shift+F12 list.
- `marks` (flash, error, warning), `goTo`, `keys`, `multiline`, `suggest="ghost"` and `listOn` work the same way.
- The foot line (`message`, `status`, `onMessage`, `hint`, copy, Format and shortcuts buttons, `sources` chips) shows
  when `message`, `hint` or `sources` is given.
- The debugger's gutter: `lineMarks` (breakpoint, conditional, log), `activeLine` and `onGutter` (a click or F9).
- Display props (`lineNumbers`, `tabSize`, `fontSize`, `bracketColors`, `folding`…) go in `options`.

```tsx
<SourceEditor bind:value={$code} language="tsx" complete={jsxCompleter({ tag: "Button", props })}
  marks={$problems} message={$note} status={$bad ? "error" : "ok"} lineMarks={$breakpoints} onGutter={toggle} />
```

## Common mistakes

- Giving the editor no room: it fills `height`; inside a flex layout give the parent a height or pass `height="100%"`.
- Passing a new `options` object with the same values on every change is fine (only changed keys are sent), but
  putting `value` or `language` in `options` is ignored: use the props.
- Expecting it to run in Node tests: the engine measures real layout; test your own logic and check the editor in a
  browser.
