`MARCH_SNIPPETS` is the **built-in list of code snippets** for March (TSX): short words that write a whole piece of code,
such as `comp` for a component or `forj` for a `<For>` list. `codeEditorPlugin` offers them in the suggestion list while the
person types in a `.js .jsx .ts .tsx` file.

## When to use

- You use `codeEditorPlugin()` and want the default set: you do not need to touch the constant, it is the default of the
  `snippets` option.
- You want your own set **in addition**: spread it (`snippets: [...MARCH_SNIPPETS, mine]`).
- You want only your own snippets, or none: pass your own array, or `[]`.

## How it works

It is a read-only array of `CodeSnippet` objects `{ word, title, body }`:

- `word`: what the person types (at least two letters) to see the snippet;
- `title`: the short name shown beside it in the list;
- `body`: the text that is inserted. `$0` marks where the caret lands, and newlines are re-indented to the line's indent.

The set today: `comp` (component), `acomp` (async component), `gcomp` (generator component, a list that fills gradually),
`sig` (a `$` signal), `computed`, `eff` (effect), `forj` (`<For>`), `ifj` (`<If>`), `tryj` (`<Try>` with loading and error
parts), `query`, `onclick` (`on:click`) and `imp` (a `march/ui` import). The `$` in `sig` and `forj` is part of the
inserted text (`let $name`, `$items`), not a placeholder, because March signals start with `$`.

Note: the titles are English source text ("Component", "Signal ($ variable)"...) with Turkish entries, so the list shows
them in the page language. A snippet you add yourself shows its `title` as written.

## Example

```tsx
import { AppUI, codeEditorPlugin, MARCH_SNIPPETS, type CodeSnippet } from "march/ui";

// Add a snippet of your own to the defaults: "card" writes a Card with a Heading.
const card: CodeSnippet = {
  word: "card",
  title: "Card with a heading",
  body: "<Card>\n  <Heading level={3}>$0</Heading>\n</Card>",
};

<AppUI panels={panels} plugins={[codeEditorPlugin({ snippets: [...MARCH_SNIPPETS, card] })]} />
```

## Common mistakes

- Defining a `word` shorter than two letters: no snippet is offered until two letters are typed.
- Forgetting `$0`: the caret goes to the end of the inserted text.
- Mutating `MARCH_SNIPPETS` (for example `push`): it is the shared default. Make a new array.
- Writing the body with tabs or fixed indentation: only the line's own indent is added to the following lines.
