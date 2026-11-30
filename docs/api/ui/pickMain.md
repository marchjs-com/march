`pickMain(sources, input)` finds which provider of a widget point would draw the main part for a given input. A widget
point is a named place in the UI that different code can fill (for example "how to show code"); `<Widget>` picks the
winner with this function and calls it. It is exported for tests and tools; application code normally just renders
`<Widget>`.

## When to use

- Testing that your provider wins (or does not) for an input, without rendering anything.
- A tool or inspector that wants to say "this content is drawn by provider X".
- Showing the widget: use **`<Widget sources={[point]} input={…} />`**, which calls `pickMain` itself.
- Adding a provider: `point.provide({ id, render, when, order })`; pass a higher `order` to take over.

## How it works

It looks at every provider of every listed point and keeps only candidates that are allowed to draw the body:

1. The provider must have `slot` `"main"` (the default); `"action"` providers add toolbar controls, never the body.
2. If it has a `when(input)` it must return true for this input (for example only for `lang: "tsx"`).
3. Among the candidates, the one with the highest `order` (default 0) wins; on a tie the **latest registered** wins.
   That is why a provider you add later replaces a built-in default with the same `order`.

If nothing qualifies it returns `undefined` and `<Widget>` draws nothing. The function reads `providers()`, which is
reactive, so inside an effect or computed it re-runs when providers are added or removed.

## Parameters

- `sources` — the widget points to consider (the result of `widgetPoint(...)`). Providers of all of them compete.
- `input` — the value that `when` and `render` receive.

## Returns

The winning `WidgetProvider` (`{ id, slot?, order?, when?, render }`), or `undefined`.

## Example

```tsx
import { widgetPoint, pickMain, Widget } from "march/ui";

type View = { text: string; format: "plain" | "markdown" };
const preview = widgetPoint<View>("note-preview", {
  defaults: [{ id: "plain", render: (v) => <pre>{v.text}</pre> }],
});
// a later provider that takes over only for Markdown notes
preview.provide({ id: "md", when: (v) => v.format === "markdown", render: (v) => <article>{v.text}</article> });

console.log(pickMain([preview], { text: "# Hi", format: "markdown" })?.id); // "md"
console.log(pickMain([preview], { text: "hi", format: "plain" })?.id);       // "plain"

function Note(props: { note: View }) {
  return <Widget sources={[preview]} input={props.note} />;
}
```

## Common mistakes

- Expecting the first registered provider to win: for equal `order` the last one does.
- Giving a provider `slot: "action"` and expecting it to draw the body: actions are placed by the main provider through
  `ctx.actions()`.
- A `when` that throws for unexpected input: guard it; it runs for every candidate on every pick.
