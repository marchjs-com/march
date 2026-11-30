`Spinner` is the small turning ring that says "busy, please wait". It is one `<span class="m-loading">` drawn with CSS
only (no SVG, no JavaScript animation): a faint ring with a coloured head that rotates. It comes in three fixed sizes
plus `"em"`, which takes the size and colour of the text around it so it fits inside a button or a sentence. By
default it is a named status ("Loading") for screen readers; `decorative` makes it a silent picture when something next
to it already says what is happening.

## When to use

- A small part of the page is busy (a table cell, a card header, next to a "Saving…" text): **Spinner**.
- A button whose action is running: Button's `loading` prop, which draws a Spinner in place of the icon and disables
  the button. Do not put your own Spinner in a Button.
- A whole page, panel or card loading: **Loader** (a large spinner with text, centred, with a delayed fade-in).
- Content with a known layout loading: **Skeleton**.
- Work with a measurable amount: **Progress**.

## How it works

`Spinner` runs once and returns the ring element. Without `decorative` it has `role="status"` and an `aria-label`
(your `label`, or "Loading" translated to the app's locale); with `decorative` it has `aria-hidden="true"` and no role.

- `size`, `label` and `class` may be accessors; `color` too. `colors` and `decorative` are read once.
- Colour: by default the head uses the theme's accent / primary colour and the track a faint version of the current
  text colour. `color="success"` (any theme token) paints a one-colour ring in that colour. `colors="brand"` or a list
  of tokens paints the ring with a conic gradient of those colours; `colors="single"` forces one colour in a
  multicolour theme (the HADİ theme paints spinners in several colours by default).
- `size="em"`: the ring is 1em wide and its head uses `currentColor`, so inside a danger button it is the button's
  text colour and size.
- The rotation is a CSS animation (0.7s per turn; under reduced motion it keeps turning slowly, 2.4s per turn). It has no timers to clean up;
  removing the element stops it.

## Props

- `size` — `"sm"` (14px), `"md"` (18px, default), `"lg"` (32px) or `"em"` (the surrounding text).
- `label` — the accessible name. Default "Loading" (translated). Say what loads: "Loading comments".
- `decorative` — `true` hides it from assistive technology (no role, no label).
- `color` — one theme colour token for the ring (`"brand-orange"`, `"success"`, `"danger"`).
- `colors` — `"brand"`, a list of colour tokens, or `"single"`.
- `class` — extra classes on the ring.

## Example

```tsx
import { Spinner } from "march/ui";
import { query } from "march/data";

function Comments(props: { api: { comments(o: { signal: AbortSignal }): Promise<{ id: string; text: string }[]> } }) {
  const comments = query(({ signal }) => props.api.comments({ signal }));
  return <section>
    <h3>
      Comments
      {/* a named status next to the heading while the list refreshes */}
      <If when={comments.refreshing()}>
        <Spinner size="sm" label="Refreshing comments" />
      </If>
    </h3>
    <If when={comments.loading()}>
      {/* the text already says it: the ring is decoration and takes the text's size and colour */}
      <p class="muted"><Spinner decorative size="em" /> Loading comments…</p>
      <Else>
        <For each={comments() ?? []} key="id">{(c) => <p>{c().text}</p>}</For>
      </Else>
    </If>
  </section>;
}
```

## Accessibility and keyboard

A named Spinner is `role="status"` with its label, so a screen reader announces it when it appears. Give it a label
that says what is loading. When visible text next to it already says it ("Loading comments…") or a surrounding region
is already a status (Loader, Button with `loading`), use `decorative` so the state is not read twice. The Spinner is
not focusable. When people ask for reduced motion, the theme's global rule shortens CSS animations, but the ring is
exempt: it keeps turning slowly so a loading state still looks alive. The label (or the text beside a decorative ring)
should still say that work is going on.

## Common mistakes

- Placing a Spinner inside a Button by hand: use `loading` on the Button; it also disables it and sets `aria-busy`.
- Many named spinners at once (one per table row): screen readers hear "Loading" many times. Name one and make the
  others `decorative`, or show one Loader for the region.
- Using `color="primary"` to match a coloured surface: on a filled button use `size="em"`, which follows the text
  colour automatically.
- Leaving a Spinner up after an error: replace it with an **ErrorBox** or an inline message.
