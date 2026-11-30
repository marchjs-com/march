`CodeViewer` is the default **main provider** of the `codeView` widget point: it draws a piece of source code read-only
and syntax-coloured, and, when the example has several files, a small file switcher above it. It is what a Code tab shows
until something else (a live editor) is registered in its place.

## When to use

- You write your own code-view provider and want to reuse the standard look as a base, or fall back to it for some inputs:
  call `CodeViewer(input, ctx)` inside your `render`.
- Show code in a normal page: use `<Widget sources={[codeView]} input={...} />`, which picks `CodeViewer` for you and adds
  Copy and Fullscreen.
- A single plain code block with no file switcher: the `CodeView` component.

## Parameters

`CodeViewer(input, ctx?)` is a function, not a JSX component you place with props; it is called with the point's input.

- `input.source`: the main file's code.
- `input.lang`: the language for colouring (`"tsx"`, `"css"`, `"ts"`…).
- `input.files`: more files `{ name, source, lang? }`. When present, a button row appears with the main file first (named
  "Example") and one button per extra file; the pressed one is shown. A file's own `lang` wins over `input.lang`.
- `input.expanded`: draws the larger fullscreen look.
- `ctx`: the widget context; `ctx.actions()` renders the registered action providers (Copy, Fullscreen…) inside the
  code view's toolbar. Without `ctx` no actions are drawn.

## Returns

An element: a `div.m-code-widget` that contains the code view for the selected file.

## How it works

The selected file is held in a signal, so choosing another file swaps the code in place; the built-in copy button of the
code view is switched off because the point supplies its own Copy action, which copies `input.source` (the main file).
The code is coloured by the `CodeView` component with the current file's language.

## Example

```tsx
import { codeView, CodeViewer } from "march/ui";

// A provider that shows a banner for large files and falls back to the standard viewer otherwise
codeView.provide({
  id: "big-file-guard",
  order: 5,
  when: (input) => input.source.length > 50_000,
  render: (input, ctx) => (
    <div>
      <p>Large file: coloured view only.</p>
      {CodeViewer(input, ctx)}
    </div>
  ),
});
```

## Common mistakes

- Expecting the Copy action to copy the file shown in the switcher: it copies `input.source`, the main file.
- Calling it without `lang`; the input type requires it.
- Placing it as `<CodeViewer />` in JSX without props: its argument is the point's `input`, so call it as shown above or use `Widget`.
