`openDrawer(render, options)` opens a side sheet from code and returns a `Promise` with its result, the same contract as
`openDialog()`: `render(close)` builds the content, `close(value)` resolves the promise, dismissing resolves
`dismissValue`. The panel is a `<Drawer>`: it slides in from an edge, can be dragged toward that edge to close, and
animates out before it leaves the page.

## When to use

- A side panel opened from a handler whose result you want back (pick a customer, edit details and return the saved
  record, a mobile action sheet): **openDrawer()**.
- A drawer that is part of your page state (an `open` signal you read elsewhere): render **`<Drawer>`**. Bottom-sheet
  options such as `snapPoints`, `modal` and `handle` work in openDrawer too (listed below).
- A centred window with the same contract: **openDialog()**.

## How it works

`openDrawer(render, opts)` is `openDialog(render, { ...opts, kind: "drawer" })`. The Drawer module is loaded with a
dynamic `import()` the first time a drawer opens, so pages that never open one do not download its gesture code. A
new reactive root owns the content; after `close(value)` the drawer slides out and the root is disposed once the
panel has left the document. It opens in the nearest `<OverlayScope>` of the caller (else the page) unless `target`
says otherwise.

## Parameters

- `render(close)` — returns the content; `close(value)` ends it.
- `options` — those of `openDialog()` that a Drawer uses:
  - `side` — `"end"` (default), `"start"`, `"top"`, `"bottom"`; `"left"` / `"right"` are aliases of start / end and
    mirror in right-to-left layouts.
  - `size` — `"sm"`, `"md"` (default), `"lg"`, `"full"`: width of a side sheet, maximum height of a top / bottom one.
  - `title`, `footer(close)`, `dismissable`, `dismissValue`, `closeButton`, `closeLabel`, `class`, `target`.
  - Drawer options passed straight through: `snapPoints`, `snap`, `onSnap(index)`, `modal`, `dragToClose`, `handle`,
    `handleLabel`.
  - `motion` — `"none"` makes it appear and leave at once; any other value slides.

## Returns

`Promise<T | undefined>` (or `Promise<T>` with `dismissValue`).

## Example

```tsx
import { openDrawer, Button } from "march/ui";

type Share = "link" | "email" | "embed";

async function shareSheet(): Promise<Share | null> {
  // a bottom action sheet on phones: drag down or tap the scrim to dismiss (null)
  return openDrawer<Share | null>((close) =>
    <div class="share-actions">
      <Button block on:click={() => close("link")}>Copy link</Button>
      <Button block on:click={() => close("email")}>Send by e-mail</Button>
      <Button block on:click={() => close("embed")}>Embed code</Button>
    </div>,
    { side: "bottom", title: "Share", dismissValue: null },
  );
}
```

## Common mistakes

- Expecting `motion: "fade"` or `"rise"`: a drawer always slides; only `"none"` changes it.
