`Accordion` stacks several sections on top of each other, each with a header you click to open or close its body. It
is the usual answer to "there is too much text to show at once, but people only need one part of it": an FAQ, the
shipping / returns / warranty blocks under a product, the advanced settings of a form. By default opening one section
closes the one that was open; with `multiple` several can stay open. The body slides open with an animated height, the
arrow at the end of the header turns, and the keyboard moves between headers with the arrow keys.

## When to use

- A list of independent sections where people read one or a few: **Accordion**.
- A single "Show more" / "Advanced options" block that opens and closes on its own: **Disclosure** is lighter (one
  trigger, one body, no list to manage).
- Sections that are alternatives to each other and should take the same place on screen (Profile / Security / Billing):
  **Tabs**. In an Accordion all headers stay visible and the content pushes the page down.
- A long nested hierarchy (folders, categories): **Tree**.
- A sequence the person goes through in order (checkout steps): **Steps**.

## How it works

`Accordion` runs once. It reads `items` once and draws one block per item: a heading (`<h3>`) holding the header
button, and a panel holding the content. Changing the `items` array later does not redraw the list; if the set of
sections changes, render the Accordion inside an `<If>` / keyed branch so a new one is built.

Which sections are open lives in an internal signal (a set of keys). The key of a section is its `id`, or its index
when it has no `id`. `open` is only the starting state: it is read once, and afterwards the Accordion owns the state.
Clicking a header toggles that key; without `multiple` every other key is dropped first, so at most one section is
open. `multiple` is read at the moment of each click, so it can be a getter that changes.

Opening and closing only change classes and attributes on elements that already exist: the item gets `is-open`, the
header button `aria-expanded`, and the panel loses or gains `inert`. The content of every section is created when the
Accordion is created, closed ones included; a closed panel is collapsed to zero height (CSS grid rows `0fr` → `1fr`,
which is what animates) and `inert`, so it cannot be focused or clicked. Components inside a closed panel are therefore
already running; if a section loads heavy data, start the load when it opens (`onToggle`) or put it behind an `<If>`.

Each header is a plain `ListRow` button: the item's `icon` goes to the start, `title` and `subtitle` in the middle
(long titles wrap, they never turn into scrolling text), and the chevron at the end. The chevron is a `Chevron` part that follows the
button's `aria-expanded` and turns as the section opens.

## Props

- `items` — the sections, an array of `{ id?, title, subtitle?, icon?, content, disabled? }`. `title` and `subtitle`
  are text or nodes; `icon` is an icon object from `march/icons`, an icon name or a node (drawn in the accent colour);
  `content` is the body (a node, text or a function). `disabled: true` makes the header a disabled button that cannot
  be opened and is skipped by the arrow keys. Read once.
- `multiple` — `true` lets several sections be open at the same time. Default `false`: one at a time.
- `open` — the sections open at first, as `id`s or indexes (`[0]`, `["shipping"]`). Default: all closed. Not reactive
  and not controlled.
- `variant` — `"separated"` (default): each section is its own card with a border and a shadow that grows when open,
  with a gap between them. `"contained"`: one framed box, sections separated by lines. Reactive.
- `chevron` — the mark at the end of every header. `true` (default): the built-in arrow pointing down that turns up.
  `false`: no mark. An icon or text (`chevron={plus}`, `chevron="›"`): your own mark, turned half way round when open.
  A function `(open, item) => node`: you draw it per section; `open` is an accessor, so `() => (open() ? "−" : "+")`
  stays live.
- `animated` — `false` opens and closes panels at once and stops the arrow from turning (adds `is-static`). Default
  `true`. With the system's "reduce motion" setting the theme shortens every transition anyway.
- `onToggle` — `(key, open) => void`, called after a header is clicked, with the clicked section's key and its new
  state. In single mode, the section that closes because another one opened is not reported.
- `class` — extra classes on the root `.m-accordion`. Inner parts for styling: `.m-acc-item` (`.is-open`),
  `.m-acc-btn`, `.m-acc-title`, `.m-acc-chev`, `.m-acc-panel`, `.m-acc-body`.
- `m:color` (common prop) — the colour scope of the whole Accordion; the header icons use its accent, e.g.
  `m:color="brand-orange"`.

## Events

`onToggle(key, open)` is the only event. Header clicks are handled inside; you do not attach `onClick` to headers.

## Example

```tsx
import { Accordion, Badge } from "march/ui";
import { truck, refresh, shield } from "march/icons";

function ProductInfo(props: { product: { id: string; warrantyYears: number } }) {
  let $opened = 0;
  return <section>
    <p>Sections read: {$opened}</p>
    {/* several sections may stay open; "shipping" is open at first */}
    <Accordion
      multiple
      open={["shipping"]}
      variant="contained"
      onToggle={(key, open) => { if (open) $opened = $opened + 1; }}
      items={[
        { id: "shipping", icon: truck, title: "Shipping", subtitle: "2-3 business days", content: <p>Free over 50 EUR.</p> },
        { id: "returns", icon: refresh, title: "Returns", content: <p>30 days, no questions asked.</p> },
        // the title can be any node; the warranty years come from props and are read when drawn
        { id: "warranty", icon: shield, title: <span>Warranty <Badge>{props.product.warrantyYears} years</Badge></span>,
          content: <p>Covers manufacturing defects.</p> },
        { id: "recall", title: "Recall notice", content: "None", disabled: true },
      ]}
    />
  </section>;
}
```

A custom mark that switches between + and − without animation:

```tsx
<Accordion items={faq} animated={false} chevron={(open) => <b>{() => (open() ? "−" : "+")}</b>} />
```

## Accessibility and keyboard

Each header is a real `<button>` inside an `<h3>`, with `aria-expanded` (`"true"` / `"false"`) and `aria-controls`
pointing to its panel. Each panel is `role="region"` labelled by its header (`aria-labelledby`), and `inert` while
closed, so screen readers and Tab skip what is not visible. Every header stays a Tab stop. While a header has focus,
↓ / ↑ move to the next / previous enabled header (wrapping around), Home and End to the first and last; Enter and
Space toggle. An Accordion nested inside a panel handles its own keys and does not move focus in the outer one.

## Common mistakes

- Expecting `open={$ids}` to control the Accordion from outside: it only sets the start. To open a section from code,
  rebuild the Accordion (keyed branch) with a new `open`, or use a stack of Disclosure components, whose `open`
  accepts a signal.
- Changing `items` and waiting for new sections to appear: the list is read once.
- Giving items no `id` and then reordering them: keys are indexes, so `open` and `onToggle` refer to positions.
- Putting an expensive component in every `content`: all of them run at once, including closed sections.
- Using `<h3>` levels that do not fit the page: the headers are always `<h3>`; place the Accordion under an `<h2>`.
