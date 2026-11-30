`snippetRows(word, pad, list?)` turns a list of code snippets into the **suggestion rows** a code editor shows for the word
being typed. `codeEditorPlugin` calls it on every completion; you call it only if you build your own completion source for
`CodeEditor`.

## When to use

- You write a custom `complete` function for a `CodeEditor` and want March's snippets (or your own) among the rows.
- You are inside `codeEditorPlugin`: you never call it, pass `snippets` as an option instead.

## How it works

It takes the word before the caret and keeps the snippets whose `word` **starts with** it (case-insensitive on the typed
part). Fewer than two typed characters return an empty list, so one letter never floods the list. For each match it builds
a `CodeSuggestion`:

- `label`: the snippet's word; `hint`: its title (translated for March's own snippets, as written for yours); `group`: "Snippets" (translated); `source`: `"march"`;
- `insert`: the body with `$0` removed and every new line followed by `pad`, so the snippet keeps the indent of the line it
  is written on;
- `back`: how many characters the caret moves back from the end of the inserted text, so it lands where `$0` was (0 when
  the body has no `$0`);
- `doc`: a definition card whose text is the body that will be inserted.

## Parameters

- `word` (`string`): what is typed before the caret (letters, digits, `$`).
- `pad` (`string`): the leading whitespace of the current line.
- `list` (`readonly CodeSnippet[]`, default `MARCH_SNIPPETS`): the snippets to search.

## Returns

`CodeSuggestion[]`: the matching rows (possibly empty).

## Example

```tsx
import { CodeEditor, snippetRows, MARCH_SNIPPETS } from "march/ui";

// A CodeEditor whose suggestions are only March's snippets.
function SnippetEditor() {
  let $code = "";
  return <CodeEditor lang="tsx" bind:value={$code} multiline
    complete={(c) => {
      const word = /[\w$]*$/.exec(c.before)?.[0] ?? "";
      const pad = /^[ \t]*/.exec(c.before.slice(c.before.lastIndexOf("\n") + 1))?.[0] ?? "";
      const items = snippetRows(word, pad, MARCH_SNIPPETS);
      return items.length ? { from: c.caret - word.length, to: c.caret, items } : null;
    }} />;
}
```

## Common mistakes

- Passing the whole line as `word`: only the last word before the caret is meant.
- Passing `pad` as the whole text before the caret: pass only the leading spaces and tabs, or the second line of a
  snippet is indented too far.
- Calling it with a one-letter word and expecting results: two characters at least.
