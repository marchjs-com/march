`tokenLines(source, lang?)` is `tokenize` with the result cut into lines: an array with one entry per line of the source,
each entry being the list of `[kind, text]` tokens of that line. It is what `CodeView` uses to draw line numbers, to
highlight single lines and to render only the lines that are visible.

## When to use

- A code view with line numbers, a gutter, per-line highlights (an error line, an added line in a diff): **tokenLines**.
- Virtualised rendering of a long file: tokenize once, then draw only the lines in view.
- A single flowing piece of code with no line logic: `tokenize`.
- A ready component: `CodeView`.

## How it works

It first normalises line endings (`\r\n` and lone `\r` become `\n`), runs `tokenize(src, lang)` over the whole text, and
then splits the tokens at newlines. Tokenizing the **whole** text first matters: a multi-line comment, template string or
JSX element keeps its colour on every line it spans, which you would lose by tokenizing line by line. A token that
contains newlines is cut at each one, and every part keeps the kind.

The result always has at least one line: an empty source gives `[[]]`. An empty line is an empty array `[]` (not a line
with an empty token), so the number of entries equals the number of lines, and line `i` is `result[i]`. A final newline
makes a last empty line, just as `"a\n".split("\n")` does. Concatenating the texts of one line gives that line's text
without the newline.

## Parameters

- `src` — the source text; any line endings.
- `lang` — language name, as in `tokenize` (`"ts"`, `"tsx"`, `"css"`, `"json"`, `"sh"`, …); default `""` (plain).

## Returns

`Token[][]`: one array of `[kind, text]` per line.

## Example

```tsx
import { tokenLines } from "march/ui";

// a code block with line numbers and one highlighted line
export function NumberedCode(props: { code: string; lang?: string; mark?: number }) {
  return <pre class="numbered">
    <For each={() => tokenLines(props.code, props.lang ?? "")}>
      {(line, i) => <div class={i() + 1 === props.mark ? "is-marked" : undefined}>
        <span class="ln">{i() + 1}</span>
        <For each={() => line()}>
          {(tok) => <span class={tok()[0] ? `m-tok-${tok()[0]}` : undefined}>{tok()[1]}</span>}
        </For>
      </div>}
    </For>
  </pre>;
}
```

## Common mistakes

- Calling it per line (`code.split("\n").map(tokenLines)`): you lose the state of multi-line strings and comments;
  pass the whole text.
- Assuming the number of lines is the number of non-empty entries: empty lines are present as `[]`.
- Expecting `\r` in the tokens: line endings are normalised first, so the text has none.
