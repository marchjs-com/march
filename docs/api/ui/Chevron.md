`Chevron` is the small arrow next to something that opens and closes: an accordion header, a "Show details" button, a
tree row, a grouped table row, a select. While closed it points one way (`direction`); when the thing opens it turns
with a short animation. It is pure decoration: the control that opens the content carries the state for assistive
technology (`aria-expanded`), and the arrow only shows it. Accordion, Disclosure, TreeView, DataGrid, NavMenu and
Breadcrumbs draw their arrows with it, so one theme change restyles all of them.

## When to use

- You build your own expandable control and want the standard arrow: **Chevron**.
- You need a whole expandable section with header and content: **Disclosure** or **Accordion** (they include the
  Chevron).
- An arrow that means "go there" (next page, external link) and never turns: an icon from `march/icons`
  (`chevronRight`, `arrowRight`) drawn with `icon`, not Chevron.

## How it works

`Chevron` runs once and returns a `<span class="m-chevron" aria-hidden="true">` with one glyph drawn pointing to the
inline end (right in left-to-right text). Everything else is CSS: two custom properties set the closed angle
(`--m-chevron-from`) and how far it turns when open (`--m-chevron-turn`), and `--m-chevron-open` (0 or 1) decides
which one applies.

Where `--m-chevron-open` comes from depends on `open`:

- `open` given (a boolean or a signal): the span gets `is-open` / `is-closed` and sets the value itself. Changing the
  signal turns the arrow.
- `open` not given: the span gets `is-auto` and **inherits** the value from the nearest ancestor that carries the
  state. Any element with `aria-expanded="true"` / `"false"` sets it, and so does the `<summary>` of a `<details>`
  element (open or closed). A Chevron inside a trigger button therefore follows the button with no wiring.

`direction` sets the closed angle and the turn: `end` (default) and `start` point sideways and turn down; `down` turns
up; `up` turns down. In a right-to-left page (`:dir(rtl)`) `end` and `start` are mirrored. The turn is a CSS transform
transition; `prefers-reduced-motion: reduce` switches it off.

## Props

- `open` — the open state: `true`, `false`, a signal or an accessor. Leave it out to follow the nearest `aria-expanded`
  ancestor or `<details>` summary.
- `direction` — where it points while closed: `"end"` (default), `"start"`, `"down"`, `"up"`. Reactive.
- `size` — `"xs"` (0.75rem), `"sm"` (default, 0.875rem), `"md"` (1rem), `"lg"` (1.25rem). Reactive.
- `motion` — `"smooth"` (default: the theme's slow duration, ease-out), `"spring"` (a springy ease) or `false` (jumps,
  no transition). Reactive.
- `icon` — your own mark instead of the chevron glyph: an icon from `march/icons`, text or a node. Draw it pointing to
  the inline end; it turns the same way. `false` draws nothing.
- `leaf` — `true` keeps the arrow's box but hides the glyph (`visibility: hidden`), so a tree leaf with nothing to open
  stays aligned with its siblings that have an arrow.
- `class` — extra classes. Other attributes (`id`, `data-*`) go to the span. `m:color` tints the arrow with the accent.

## Example

```tsx
import { If, For } from "march";
import { Chevron, Button } from "march/ui";

function OrderSummary(props: { items: { name: string; qty: number }[] }) {
  let $open = false;
  return <section class="summary">
    {/* the Chevron inside follows the button's aria-expanded: no `open` needed */}
    <Button variant="ghost" aria-expanded={$open} aria-controls="order-lines" on:click={() => { $open = !$open; }}>
      {props.items.length} items <Chevron direction="down" />
    </Button>
    <If when={$open}>
      <ul id="order-lines">
        <For each={props.items}>{(item) => <li>{item().qty} × {item().name}</li>}</For>
      </ul>
    </If>
  </section>;
}

// driven directly, with a spring and a larger size
const Row = (p: { open: boolean }) => <Chevron open={p.open} motion="spring" size="lg" m:color="primary" />;
```

## Accessibility and keyboard

The arrow is `aria-hidden="true"`: screen readers skip it. Put the state on the control that toggles
(`aria-expanded` on the button), which is also what the arrow follows when `open` is omitted. The arrow is not
focusable and has no keyboard behaviour. Reduced motion turns the animation off.

## Common mistakes

- Relying on the automatic mode inside a tree: the nearest `aria-expanded` ancestor of a nested row may be an open
  parent, so a closed child would turn too. Pass `open` per row.
- Using Chevron as the only sign of state, without `aria-expanded` on the trigger: sighted users see it, screen reader
  users do not.
- Drawing your own `icon` pointing down: the turn assumes it points to the inline end, so it ends up at the wrong angle.
