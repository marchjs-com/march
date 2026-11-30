`openDialog(render, options)` opens a modal dialog from code and gives you a `Promise` that resolves with the dialog's
result. You do not keep an `open` signal or place a `<Dialog>` in your tree: you call it from a click handler,
`await` it, and continue with the value the person chose. It is the same panel as `<Dialog>` (focus trap, Escape,
scrim, focus restore, scroll lock), so everything said there about behaviour applies here too.

## When to use

- A window whose only job is to return a value to the code that opened it (pick a template, choose a file, fill a
  small form): **openDialog()**.
- A window that is part of a page's state (it should open from a URL, or stay open while other state changes):
  **Dialog** with an `open` signal.
- A yes / no question, one text value or a reason: **confirm()**, **prompt()**, **askReason()** are built on
  openDialog and already done.
- A side sheet with the same promise contract: **openDrawer()**.

## How it works

`openDialog` creates a new reactive root, calls `render(close)` once to build the content, builds the frame and puts
it in the dialog layer. `close(value)` resolves the promise with `value`, disposes the root (every effect, listener and
child created by `render` and `footer` is cleaned up) and returns focus to the element that was focused before. Calling
`close` a second time does nothing. Escape, a click on the scrim and the × resolve the promise with `dismissValue`
(default `undefined`).

The content is created outside any component, so it has no owner from the caller: signals you create inside `render`
live exactly as long as the dialog. Reactive values from outside (a signal of the page) can still be read inside it.

By default the dialog opens in the nearest `<OverlayScope>` of the code that calls it (for example a preview frame),
otherwise on the whole page.

## Parameters

- `render(close)` — returns the content (a node, an array, text). `close(value)` ends the dialog and resolves the
  promise with `value`.
- `options` (all optional):
  - `title` — heading in the head bar; it also names the dialog. Without it there is no head bar and no ×.
  - `size` — `"sm"`, `"md"` (default), `"lg"`, `"full"`; may be a signal.
  - `footer(close)` — returns the bottom bar (buttons); it receives the same `close`.
  - `dismissable` — `false`: Escape, scrim and × do not close it (the × is hidden). Default `true`.
  - `dismissValue` — what the promise resolves with when the dialog is dismissed. Default `undefined`.
  - `closeButton` — `true` (default), `false`, or your own icon / node for the ×; `closeLabel` — its accessible name
    (default "Close").
  - `motion` — `"scale"` (default), `"fade"`, `"rise"`, `"none"`.
  - `target` — `"nearest"` (default: the nearest OverlayScope, else the page), `"page"`, or a scope element.
  - `class` — classes on the panel; `role` — panel role (default `"dialog"`; confirm uses `"alertdialog"`).
  - `kind: "drawer"` with `side` — opens a Drawer instead (this is what `openDrawer()` does).

## Returns

`Promise<T | undefined>`: the value given to `close`, or `dismissValue` when dismissed. When you pass `dismissValue`,
the type becomes `Promise<T>`.

## Example

```tsx
import { openDialog, Button } from "march/ui";

type Plan = "free" | "team" | "business";

async function choosePlan(): Promise<Plan | null> {
  // dismissValue: Escape or the scrim resolve with null instead of undefined
  return openDialog<Plan | null>((close) =>
    <div class="plans">
      <Button on:click={() => close("free")}>Free</Button>
      <Button variant="primary" on:click={() => close("team")}>Team</Button>
      <Button on:click={() => close("business")}>Business</Button>
    </div>,
    { title: "Choose a plan", size: "sm", dismissValue: null },
  );
}

// in a component: <Button on:click={async () => { const plan = await choosePlan(); if (plan) $plan = plan; }}>Change plan</Button>
```

## Common mistakes

- Forgetting that dismissing resolves `undefined` (or your `dismissValue`): always handle the "no answer" case.
- Never calling `close`: the promise stays pending until the person dismisses it. Every button that finishes the task
  should call `close(value)`.
- Creating content outside `render` and passing it in: it is then owned by the caller and not cleaned up with the
  dialog. Build the nodes inside `render`.
- Using `dismissable: false` without a button that calls `close`: the person cannot leave the dialog.
