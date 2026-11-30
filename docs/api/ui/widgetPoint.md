`widgetPoint(id, opts?)` creates (or finds) a **named slot in the UI that other code can fill**. Think of it as a socket:
the place that draws something (a code viewer, a file preview, a message body) says "here is a point called
`code-view`", and anyone, including your app, a plugin or a later feature, can plug in a **provider** that draws it better,
for a certain kind of input, or adds a toolbar button. The slot is drawn with `<Widget>`.

## When to use

- You are building a component whose content should be replaceable or extendable without editing it: a preview that
  different file types draw differently, a message body with custom renderers, a toolbar with contributed actions:
  **widgetPoint**.
- You only want to show data one way: write a component; points are for open-ended extension.
- You are an app developer who only *uses* a ready point (for example the code view's): call `point.provide(…)` on it;
  you do not create points.

## How it works

`widgetPoint("code-view", { defaults })` keeps a registry of points by id: calling it again with the same id returns the
**same** point (so modules can each ask for it without sharing an import, and `opts` of later calls are ignored). A point
holds a reactive list of providers, starting with its `defaults`.

A **provider** is `{ id, render(input, ctx), slot?, order?, when? }`:

- `slot: "main"` (default) draws the body. Only one main provider is used: among those whose `when(input)` accepts the
  input, the one with the highest `order` wins, and on a tie the latest registered wins, so a later provider replaces the
  default without removing it.
- `slot: "action"` adds a control (Copy, Fullscreen, …): all matching action providers are drawn, sorted by `order`, and the
  main provider places them with `ctx.actions()`.
- `when(input)` limits a provider to inputs it can handle (for example `input.lang === "tsx"`).
- `render(input, ctx)` returns the node to draw; `ctx.input` is the input and `ctx.actions()` the toolbar controls.

`point.provide(provider)` registers a provider (an existing provider with the same `id` is replaced) and returns a
function that removes it; inside a component or effect it is removed automatically with its owner. `point.providers()`
reads the list reactively.

## Parameters

- `id` — a unique name for the point (`"code-view"`).
- `opts.defaults` — providers that are always present; they lose ties to providers registered later.

## Returns

A `WidgetPoint<P>`: `{ id, provide(provider), providers() }`, where `P` is the input type.

## Example

```tsx
import { widgetPoint, Widget } from "march/ui";

interface Doc { name: string; text: string }

// the point, defined next to the component that draws it, with a plain default renderer
export const docView = widgetPoint<Doc>("doc-view", {
  defaults: [{ id: "plain", render: (d, ctx) => <div>{ctx.actions()}<pre>{d.text}</pre></div> }],
});

// anywhere else (an app, a feature): a better renderer for markdown files only…
docView.provide({
  id: "markdown",
  when: (d) => d.name.endsWith(".md"),
  render: (d, ctx) => <article class="markdown">{ctx.actions()}<h1>{d.name}</h1><p>{d.text}</p></article>,
});
// …and a toolbar action for every document
docView.provide({
  id: "copy",
  slot: "action",
  render: (d) => <button on:click={() => navigator.clipboard.writeText(d.text)}>Copy</button>,
});

export const DocPanel = (props: { doc: Doc }) => <Widget sources={[docView]} input={props.doc} />;
```

## Common mistakes

- Giving two providers the same `id`: the second replaces the first.
- A `main` provider with no `when` and a high `order`: it wins for every input and hides the others.
- Forgetting that `render` is for one input: it is called again when `input` changes, so keep it a pure function of its
  arguments.
- Putting `opts.defaults` on a second call and expecting it to apply: the first creation decides.
