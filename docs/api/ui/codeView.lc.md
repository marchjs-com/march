`codeView` is a **widget point**: a named slot that every "Code" tab in March's playgrounds and examples draws. By
default it shows the code with `CodeViewer` (read-only, syntax-coloured) and two actions, **Copy** and **Fullscreen**.
Because it is a point, another part of the app can *provide* a different main widget (for example a live editor) and every
Code tab switches to it at once, without any of them changing.

## When to use

- You are writing a page that shows a piece of source code and want the standard viewer with its tools: draw the point with
  `<Widget sources={[codeView]} input={{ source, lang }} />`.
- You want every code view in the app to become an editor, a diff or something else: register a provider:
  `codeView.provide({ id: "editor", render: (input, ctx) => ... })`.
- A single read-only code block with no point or actions: use the `CodeView` component directly.

## How it works

`widgetPoint("code-view", { defaults })` creates (or returns the already created) point with three default providers:

- `viewer`: the main widget, `CodeViewer`.
- `copy`: an action slot (order 10) with a copy button for `input.source`.
- `fullscreen`: an action slot (order 20) that opens the same point inside a full-size dialog, with `expanded: true` so the
  fullscreen button hides itself there.

The input has `source` and `lang` (required), plus optional `files` (more files of a multi-file example: a file switcher
appears), `apply(src)` and `reset()` (live editors call them to re-run the demo and go back), `readOnly` and `expanded`.
A main provider you add with `provide(...)` replaces the default viewer (the highest `order` wins, a later one on a tie), and `provide` returns a function that
removes it again.

## Example

```tsx
import { Widget, codeView } from "march/ui";

// The standard code tab: coloured code with Copy and Fullscreen
export const CodeTab = () => (
  <Widget
    sources={[codeView]}
    input={{
      source: "let $count = 0;\nconst inc = () => $count++;",
      lang: "tsx",
      files: [{ name: "styles.css", source: ".box { gap: 1rem }", lang: "css" }],
    }}
  />
);

// Somewhere at start-up: replace the viewer by your own editor everywhere
const stop = codeView.provide({ id: "editor", render: (input) => <MyEditor code={input.source} lang={input.lang} onChange={input.apply} /> });
// stop();  // puts the default viewer back
```

## Common mistakes

- Expecting your provider to win without checking `order`: among main providers the highest `order` wins, and on a tie the
  one registered later; the default viewer has order 0.
- Writing a custom main widget that ignores `ctx.actions()`: the Copy and Fullscreen buttons are drawn by whoever renders
  the main widget, so call `ctx.actions()` where you want them (CodeViewer puts them in the code view toolbar).
- Forgetting `lang`: it is required (it picks the colouring and titles the fullscreen dialog).
- Using the point for something that is not code; it is specific to the Code tab's `CodeViewInput`.
