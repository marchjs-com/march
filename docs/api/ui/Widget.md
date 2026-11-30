`Widget` draws a **widget point**: a named slot (made with `widgetPoint`) whose content is supplied by providers that any
part of the app can register. You give it the point(s) and an `input` (the thing to show: a file, a message, a block of
code), and it picks the best provider for that input, calls it, and puts the result, plus any toolbar actions
that other code added, on the screen.

## When to use

- A component should show content that other code can replace or extend: a code view that has copy and fullscreen
  actions today and a "run" button tomorrow, a file preview with a renderer per file type: **Widget**.
- A fixed view of known data: write a plain component; `Widget` earns its place only when extension is the point.
- Defining the slot itself: `widgetPoint(id, { defaults })`; `Widget` only draws it.

## How it works

`Widget` runs once and returns a `<div class="m-widget" data-widget="<id of the chosen provider>">`. Inside, three
reactive pieces are kept:

1. **The main provider.** Among the providers of all `sources` whose `slot` is `"main"` (the default) and whose
   `when(input)` accepts the input (or has no `when`), the one with the highest `order` is chosen; on a tie the one
   registered last wins, so a later provider replaces a default. If none matches, the widget draws nothing.
2. **The action providers.** Providers with `slot: "action"` that accept the input, sorted by `order`.
3. **The input.** `props.input` is read live: when it changes, the main provider is chosen again and `render` is called
   again for the new input. Changing the registered providers (a plugin loads later) also redraws.

The chosen provider's `render(input, ctx)` is called without tracking, so it draws once per change. `ctx.input` is the
input and `ctx.actions()` returns the rendered action controls; the main provider decides where they go (usually a
toolbar). The `data-widget` attribute holds the id of the provider that is drawing, useful for styling and tests.

## Props

- `sources` — the widget points to draw from (an array: a widget can combine several points).
- `input` — what the providers receive, of the points' input type. Live: pass `input={{ source: $code, lang: "tsx" }}`.
- `class` — extra classes on the root (it always has `m-widget`).

## Example

```tsx
import { widgetPoint, Widget } from "march/ui";

interface Snippet { source: string; lang: string }

const snippetView = widgetPoint<Snippet>("snippet-view", {
  // the default body: it places the actions in a row above the code
  defaults: [{
    id: "plain",
    render: (s, ctx) => <div>
      <div class="actions">{ctx.actions()}</div>
      <pre>{s.source}</pre>
    </div>,
  }],
});

// a contributed action, available to every snippet
snippetView.provide({
  id: "copy",
  slot: "action",
  order: 1,
  render: (s) => <button on:click={() => navigator.clipboard.writeText(s.source)}>Copy</button>,
});

export function SnippetBox() {
  let $code = "let $n = 0;";
  return <div>
    <textarea bind:value={$code} />
    {/* redraws when $code changes */}
    <Widget sources={[snippetView]} input={{ source: $code, lang: "ts" }} />
  </div>;
}
```

## Accessibility and keyboard

`Widget` adds no role or behaviour of its own: the accessibility of what you see comes from the providers' output. Give
action controls real buttons with labels and keep the toolbar in a sensible Tab order (that is where the main provider
puts `ctx.actions()`).

## Common mistakes

- Expecting several main providers to be drawn: only one (the best match) is; use `slot: "action"` for additions.
- A provider that ignores `ctx.actions()`: the actions registered for the point never appear.
- Creating a new `input` object by hand on every render when nothing changed: it redraws on every new object; keep the
  input stable (a signal or a computed value).
- Using `Widget` without a source: with `sources={[]}` nothing is drawn.
