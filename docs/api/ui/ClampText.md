`ClampText` shows a long text folded to a fixed number of lines, with a "more" switch that opens the rest and a "less"
switch that folds it again. It is for text whose length you do not control: a post in a feed, a user's bio, a product
description in a card. The fold is done with CSS line clamping, so the whole text stays in the page (search, copy and
screen readers see all of it); only what is drawn is cut. The switch appears only when the text is really longer than
the fold: a short text shows no button at all.

## When to use

- A paragraph that may be long and should not push the rest of a card or list down: **ClampText**.
- A single line (a title, a file name in a row) that should scroll on hover instead of being cut: **OverflowText**.
- Several sections that each open and close under a heading: **Accordion**.
- Text that must never be cut (legal text, error messages): plain `<p>`; do not fold it.

## How it works

`ClampText` runs once and returns a wrapper `div.m-clamp` with two children: the text element (`p` by default) and,
when needed, the switch. While folded the text element has the class `is-clamped` and the CSS variable
`--m-clamp-lines`, which sets `-webkit-line-clamp` / `line-clamp`.

- Measuring: after layout (a microtask after each change of `lines`, `open` or `text`) and whenever the box is resized
  (a ResizeObserver), it compares the text's `scrollHeight` with its `clientHeight`. Only if the folded text cuts
  something does the switch appear, so making the window narrower can make the button appear.
- State: uncontrolled by default (it keeps its own open / folded state, starting from `defaultOpen`). Pass `open` to
  control it from outside; the component then shows your value, and `onOpenChange(next)` tells you when the person
  pressed the switch, so you write it back.
- The switch is a `Button` with `variant="link"`, class `m-clamp-toggle`, `aria-expanded` and `aria-controls` pointing
  at the text's generated `id`.
- `lines`, `text` and `open` accept accessors / signals and stay live.

## Props

- `text` — the text (string, node or accessor). If it is not given, `children` are used.
- `lines` — how many lines show while folded. Default `3`. `0` never folds (and never shows the switch). Live.
- `expandable` — the switch. `true` (default): shown only when the text does not fit. `false`: the text is folded and
  can never be opened (a fixed preview). `"always"`: the switch is shown without measuring (when the text is known to
  be long, or when it cannot be measured, e.g. built inside a hidden panel).
- `collapsible` — after opening, show "less" to fold again. Default `true`; `false` leaves the text open for good.
- `open` — controlled state: `true` shows the whole text. Value, accessor or signal.
- `defaultOpen` — the first state when uncontrolled. Default `false`.
- `onOpenChange(open)` — called when the switch opens or folds the text.
- `labels` — `{ more, less }`: your own text or node for the switch. Defaults "more" / "less", translated (Turkish
  "devamı" / "daha az" ship with March).
- `as` — the text element: `"p"` (default), `"div"` (when the text contains block elements) or `"span"`.
- `class` — extra classes on the wrapper.

## Events

`onOpenChange(open: boolean)` after each press of the switch. Nothing fires by itself: resizing only shows or hides
the switch.

## Example

```tsx
import { ClampText } from "march/ui";
import { For } from "march";

function Feed(props: { posts: { id: string; author: string; body: string }[] }) {
  return <For each={props.posts} key="id">{(post) =>
    <article class="post">
      <strong>{post().author}</strong>
      {/* three lines, then "more"; short posts show no button */}
      <ClampText lines={3} text={post().body} />
    </article>
  }</For>;
}

function Bio(props: { text: string }) {
  let $open = false;
  return <section>
    {/* controlled: the parent knows whether the bio is open */}
    <ClampText text={props.text} lines={2} open={$open} onOpenChange={(v) => { $open = v; }}
      labels={{ more: "Read the full bio", less: "Show less" }} />
    <p class="hint">{$open ? "Full bio" : "Preview"}</p>
  </section>;
}
```

## Accessibility and keyboard

The switch is a real button (Tab, Enter, Space) with `aria-expanded` and `aria-controls`. Because folding is only a
visual clip, screen readers read the whole text even while it is folded; the button is for sighted readers. Keep the
labels short and meaningful ("Read more about this product" says more than a bare arrow).

## Common mistakes

- Expecting a fold by character count: `lines` counts rendered lines, so the cut depends on the box width and font.
- Passing `open={$open}` without `onOpenChange`: the switch then cannot change what is shown, because your value wins.
- Folding a text inside a hidden container (a closed tab): it cannot be measured until it is laid out; it is measured
  again when its size changes, or use `expandable="always"`.
- Using the default `as="p"` for content with block elements (lists, paragraphs): HTML does not allow them inside
  `<p>`; use `as="div"`.
