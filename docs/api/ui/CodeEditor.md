`CodeEditor` is a field for typing a piece of code, with the comforts of a small IDE: the text is coloured as you type
(even unfinished code), a suggestion list opens at the caret, Tab indents, brackets close themselves, Ctrl+F finds,
and problems can be underlined with a status line below. It is built on a real `<textarea>`, so typing, selection,
IME, spell checking and screen readers behave natively. It does **not** run, compile or check anything: your code
reads `value`, decides what it means, and tells the editor (through `marks`, `message`, `status`, `complete`…) what to
show. Think of it as the editing surface; the language knowledge is yours to plug in.

## When to use

- Letting people write or edit a snippet: a formula, a filter expression, a CSS rule, a JSON config, a short script,
  the props of a component in a playground.
- A one-line code input (`multiline={false}`), such as a query or a regular expression.
- To only **show** code that nobody edits: use **CodeView** (it has copy and line numbers, and no editing cost).
- For plain text or long prose: **TextArea**. For a whole multi-file IDE: build it from CodeEditor plus your own tabs and
  language service.

## How it works

The component runs once. The text is drawn three times in the same place: a back layer for marks (indent guides, the
caret's line, matching brackets, other occurrences of the word, find matches), the coloured copy, and the `<textarea>`
on top with transparent text (the caret and selection are the browser's own). Colours come from `tokenize` (the same
tokenizer as CodeView) and are theme tokens (`--m-syn-kw`, `--m-syn-str`, …), so you restyle by setting variables.

The value works like every March control: a plain initial value, a signal as `value`, or `bind:value={$code}`. `onChange`
is called on every edit with the whole text.

**Suggestions.** You provide `complete(ctx)`, called after typing and on Ctrl+Space with `{ value, caret, before, forced,
typed }`. Return `{ from, to?, items }` (rows and the text range a picked row replaces) or `null` for no list. It may return
a promise (a language service in a worker): the list opens when it resolves if the text and caret have not moved. A row is
`{ label, hint?, insert?, back?, again?, source?, head?, group?, doc?, priority? }`. `jsxCompleter` is a ready-made
`complete` for the props of one JSX tag. With `suggest="ghost"` the likeliest row is written faintly after the caret
and Tab takes it.

**Information.** `describe` shows the definition of the highlighted row; `signature` shows a function's parameters
inside its parentheses; `hover` documents the word under the pointer; `definition` (F12 / Ctrl+click), `rename` (F2),
`format` (Shift+Alt+F), `fixes` (Ctrl+.) and `references` (Shift+F12) turn on those commands when you supply them.

**Marks and the status line.** `marks` underline or flash ranges (`kind`: `flash` glows once, `error` and `warning` stay
underlined; `title` is the tooltip). `message` is the foot line, `status` its dot (`ok`, `error`, `false`), `onMessage`
makes the message a button. `goTo` puts the caret somewhere from outside.

## Props

The full list is long; the groups below cover it.

- Value: `value` / `bind:value`, `onChange`, `readonly`, `disabled`, `id`, `name`, `class`, `m:color`.
- Language: `lang` (`"tsx"` default; also js, ts, jsx, css, html, json, sh; `""` for none), `palette` (`"ide"` default, or
  `"theme"` for the CodeView colours), `tabSize` (default 2), `multiline` (`false`: Enter writes no new line).
- Suggestions: `complete`, `describe`, `signature`, `suggest` (`"list"` default or `"ghost"`), `listOn` (default `"."`),
  `listAfter` (default 2), `sources` / `source` / `onSourceChange` (chips filtering rows by `source`),
  `suggestionsLabel`.
- Editing aids, all on by default and each a boolean (or getter): `autoClose`, `bracketColors`, `matchBrackets`,
  `guides`, `currentLine`, `occurrences`, `pasteIndent`, `linkedTags`, `multiCursor`, `stickyScroll`, `folding`.
  `keys` takes `false` (no editor keys: Tab moves focus) or an object that turns single commands off
  (`{ comment: false }`).
- Gutter: `lineNumbers` (default off), `lineMarks`, `activeLine` (a debugger's line), `onGutter`.
- Look: `fontSize` / `onFontSizeChange` (Ctrl+= / Ctrl+- / Ctrl+0), `lineHeight` (1.7), `flash`, `colorOf`, `inlays`.
- Foot bar: `message`, `status`, `onMessage`, `hint`, `copy` (default true), `copyLabel`, `shortcuts` (the menu of keys,
  default true), `moreShortcuts`, `shortcutsLabel`.
- History: `history` (`{ key?, limit? }`, default limit 500; `key` keeps it in `sessionStorage`; `false`: the browser's
  undo).
- Other: `onSave` (Ctrl+S), `onBlur`, `inputRef`, `label` (default "Code").

## Example

```tsx
import { CodeEditor, jsxCompleter } from "march/ui";

function PropsEditor() {
  let $code = '<Button variant="primary">Save</Button>';
  // Your own check: here, a missing closing tag
  const bad = () => !$code.includes("</Button>");
  return <CodeEditor bind:value={$code} lang="tsx" lineNumbers
    status={bad() ? "error" : "ok"}
    message={bad() ? "Missing </Button>" : "Looks good"}
    marks={bad() ? [{ from: 0, to: $code.length, kind: "error", title: "Unclosed tag" }] : []}
    complete={jsxCompleter({ tag: "Button", props: [
      { name: "variant", hint: "look", values: ["primary", "secondary", "ghost"] },  // variant="…" offers its values
      { name: "disabled" },                                                          // a bare prop
    ] })}
    onSave={(code) => console.log("saved", code)} />;
}
```

## Accessibility and keyboard

The field is a native `<textarea>` named by `label`, described by the foot line (a polite live region, so a new message
is read). The coloured copy is hidden from assistive technology. With the list open the field keeps focus and gets
`aria-controls` / `aria-activedescendant`: ↑ ↓ move, Enter or Tab pick, Escape closes, Ctrl+Space opens. The editor keys
are an IDE's: Tab / Shift+Tab indent, Enter keeps the indent, Ctrl+/ comments, Alt+↑/↓ move lines, Ctrl+F / Ctrl+H find
and replace, Ctrl+G goes to a line. Tab is the editor's, which can trap keyboard users: **Esc then Tab** leaves it, and
`keys={false}` gives Tab back to the page. The "Keyboard shortcuts" menu in the foot line lists every key. The flash
animation is skipped with reduced motion.

## Common mistakes

- Expecting it to validate: nothing is checked unless you compute `marks`, `message` and `status` yourself.
- Returning suggestions with a wrong `from`: the pick replaces `[from, to)`; use `ctx.caret` minus the length of the word
  being typed.
- Rewriting the value on every key from `onChange` (trimming, reformatting): the caret
  jumps. Tidy in `onBlur` or with `format`.
- Putting it in a space where the page already uses Ctrl+S, Ctrl+F or Tab: the editor takes them while it has focus;
  turn single ones off with `keys`.
