`tokenize(source, lang?)` is March's tiny syntax highlighter: it cuts a piece of source code into a list of
`[kind, text]` pairs ("this word is a keyword", "this part is a string") so a viewer can colour each part. It is the
engine inside `CodeView`, the `CodeEditor` and the terminal, exported for code that draws its own highlighted output.

## When to use

- You show code in your own component (a diff view, a log line, a custom editor) and want colours: call `tokenize` and
  build one element per token.
- You just want a highlighted block: use `CodeView`, which does this for you, with line numbers and copy.
- You need tokens split per line (to number lines, or to highlight a changed line): `tokenLines`.
- You need a real parser (types, scopes, errors): this is a one-pass colouring, not a parser.

## How it works

One pass over the text, no dependencies, no HTML output. `lang` (case-insensitive) selects the rules:

- `js`, `ts`, `jsx`, `tsx`, `mjs`, `javascript`, `typescript` — keywords, literals, strings and template strings (the
  `${…}` inside is coloured as code), numbers, comments, function calls, type-looking names and members after a dot;
- `jsx` / `tsx` also understand tags, attributes (`on:click`, `bind:value`, `aria-label`), text between tags and `{…}`
  expressions;
- `css`, `html` / `xml` / `svg`, `json` (keys are told from values), `sh` / `bash` / `shell` / `console` (`#` comments).

Any other language (or none) gives one plain token, `["", src]`, so unknown text is shown unchanged. Each token's kind is one
of `""` (plain), `com`, `str`, `num`, `kw`, `lit`, `tag`, `attr`, `fn`, `punct`, `type`, `prop`; the viewer maps a kind to
the CSS class `m-tok-<kind>` and the theme decides the colours. Neighbouring tokens of the same kind are merged, and the
texts of all tokens joined together are exactly the input, so nothing is lost or reordered.

The tokenizer is forgiving: an unclosed string or comment is coloured up to the end of the text, and it never throws on
broken code, which is what you want while someone is typing.

## Parameters

- `src` — the source text (it may be incomplete or invalid).
- `lang` — the language name as above; default `""` (plain).

## Returns

`Token[]`, where `Token` is `[kind: TokenKind, text: string]`.

## Example

```tsx
import { tokenize } from "march/ui";

// draw a one-line snippet with coloured spans; text nodes only, never innerHTML
export function Snippet(props: { code: string; lang: string }) {
  return <code class="snippet">
    <For each={() => tokenize(props.code, props.lang)}>
      {(tok) => <span class={tok()[0] ? `m-tok-${tok()[0]}` : undefined}>{tok()[1]}</span>}
    </For>
  </code>;
}

// tokenize("const n = 42", "ts") gives roughly
// [["kw","const"], [""," n "], ["punct","="], [""," "], ["num","42"]]
```

## Common mistakes

- Putting the token text into `innerHTML`: set it as text (`{tok()[1]}`); tokens are plain text, not escaped HTML.
- Expecting different colours for different identifiers: only the kinds above exist; the theme colours them.
- Highlighting a huge file on every key press: tokenize once per change, and split with `tokenLines` for virtualised views.
- Using `lang="javascript "` or a file name: pass the bare language name (`"ts"`).
