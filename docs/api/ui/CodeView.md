`CodeView` shows source code that people read and copy but do not edit: a snippet in documentation, the generated
config a wizard produced, a request body in a log viewer. It draws a monospace block with line numbers, syntax colours
for the common web languages, a toolbar with the language name, a Wrap toggle and a Copy button. The code is always
inserted as text nodes, never as HTML, so showing untrusted code is safe.

## When to use

- Code to read and copy: **CodeView**.
- Code the person edits (with cursor, undo, completion): **CodeEditor**.
- A short inline token inside a sentence (`npm run build`, a prop name): a plain `<code>` element.
- A keyboard shortcut: **Kbd**.

## How it works

`CodeView` runs once and returns `div.m-code`. Inside: a `PanelHeader` (`.m-code-bar`) with the language label at the
start and the tools at the end, then a focusable `pre.m-code-pre > code`. Each source line becomes a
`span.m-code-line` holding an optional line number (`span.m-code-ln`, `aria-hidden`, not selectable) and the text
(`span.m-code-text`), followed by a real newline, so selecting and copying gives plain code.

- `code` may be a signal or accessor: when it changes, the lines are tokenized and drawn again.
- Highlighting uses the built-in tokenizer (`tokenLines` from `ui/highlight.ts`): js / ts / jsx / tsx, css, html,
  json and sh (also `bash`, `shell`, `console`). Other languages are shown plain. Tokens become
  `span.m-tok-<kind>` (`kw`, `str`, `num`, `com`, `tag`, `attr`, `fn`, `type`, `punct`, `lit`) coloured with the
  theme's text-safe tokens, so every theme stays readable.
- Wrap state lives inside the component: `wrap` only sets the first state; the Wrap button toggles it and the root
  gets `is-wrapped` (lines break and the number column stays aligned).
- The scroll area is capped at `70vh` and scrolls in both directions.
- Copy uses **CopyButton**, which copies the current `code` value (not the rendered text) and announces "Copied".

## Props

- `code` — the source (required). String, `null` / `undefined` (empty) or accessor. Windows line endings are
  normalised.
- `lang` — the language: shown in the toolbar and used for colours.
- `highlight` — colours. Default: on when `lang` is a known language; `false` shows plain text even then.
- `lineNumbers` — default `true`.
- `wrap` — initial wrap state, default `false`. Not reactive.
- `copy` — the Copy button, default `true`.
- `copyLabel` — its text (default "Copy", translated). String or accessor.
- `wrapButton` — the Wrap toggle, default `true`.
- `wrapLabel` — its text (default "Wrap", translated). String or accessor.
- `buttons` — `"text"` (default) or `"icon"`: icon-only buttons whose text becomes their tooltip and accessible name.
- `langLabel` — what the toolbar shows for the language: your own text or node (a file name: `"Counter.tsx"`), or
  `false` to hide it. Default: `lang`. Hiding it keeps the colours.
- `tools` — extra controls placed after Wrap (a "Run" button, a link to the file).
- `toolbar` — `false` removes the whole toolbar and leaves only the code.
- `label` — accessible name of the scroll area (default "Code"). String or accessor.
- `class` — extra classes on the root.

## Example

```tsx
import { CodeView, Button } from "march/ui";

function InstallSteps(props: { token: string }) {
  let $pkg = "npm";
  // the command follows the chosen package manager
  const $cmd = $pkg === "npm" ? `npm install` : `pnpm install`;
  return <section>
    <Button size="sm" pressed={$pkg === "pnpm"} on:click={() => { $pkg = $pkg === "npm" ? "pnpm" : "npm"; }}>
      Use pnpm
    </Button>
    {/* a live value: redrawn when $cmd changes; no line numbers for a one-liner */}
    <CodeView code={$cmd} lang="sh" lineNumbers={false} toolbar={false} />
    {/* a file with its name in the toolbar and compact icon buttons */}
    <CodeView code={`export const token = "${props.token}";`} lang="ts" langLabel="config.ts" buttons="icon"
      label="Generated config" />
  </section>;
}
```

## Accessibility and keyboard

The `pre` has `tabindex="0"` and an `aria-label` (`label`), so keyboard users can focus it and scroll with the arrow
keys. Line numbers are `aria-hidden` and `user-select: none`: screen readers and copy get only the code. The Wrap
button is a toggle with `aria-pressed`; with `buttons="icon"` both buttons keep their text as accessible name and
tooltip. Colours come from theme text tokens with enough contrast in light and dark themes.

## Common mistakes

- Passing HTML to get colours (`code={highlightedHtml}`): it is shown as text. Give the raw source and `lang`.
- Expecting `wrap={$wrap}` to keep following a signal: it only sets the first state; the button owns it afterwards.
- Writing your own `<pre>` with a copy button next to it: CodeView already handles numbers, copy, wrap and focus.
- Using CodeView for a single word inside a sentence: use `<code>`; CodeView is a block.
