`Icon` draws one icon as an inline `<svg>`. It takes an icon object (`of={users}`), paints it in the current text colour
at a size from a small scale, and is decorative by default (hidden from screen readers) unless you give it a `label`.
It is the plain building block that `Button`, `NavMenu`, `Empty`, `Card` and other components use internally when you
pass them `icon={...}`; you use it directly when an icon stands on its own in your layout.

## When to use

- An icon in the middle of your own markup (next to a heading, in a status line): **Icon**.
- An icon inside a March component with an `icon` prop (Button, Card, Stat…): pass the icon to that prop; no `<Icon>`.
- An icon-only button: **IconButton**, which also handles focus and the required accessible label.
- An icon chosen by name at run time (`"lucide:user"`): `<Icon name="…">` from `march/icons/packs`.

## How it works

`Icon` runs once and returns an `<svg>`. Inside it, an effect reads `of`, `size`, `label` and `class`, and repaints the
same `<svg>` element in place, so these props can be signals (`size={$size}`) without re-creating the element. It
uses `paintIcon`: viewBox `0 0 24 24`, `data-icon` set to the icon's name, `focusable="false"`, shapes rebuilt with
`createElementNS`. The element has classes `m-svg` and `m-svg-<size>`; the stroke is `currentColor`, so an icon takes the
colour of the text around it (set `color` on a parent), and its stroke width follows the theme's `--m-icon-stroke`.

- Without `label`: `aria-hidden="true"`, no role (decorative).
- With `label`: `role="img"` and `aria-label`, so it is announced.

## Props

- `of` — the icon object to draw (required): an import from `march/icons` (`users`) or your own `defineIcon(...)`.
- `size` — `"xs"` 12px, `"sm"` 14px, `"md"` 16px (default), `"lg"` 20px, `"xl"` 24px, or `"em"` to follow the surrounding font
  size. Live values are allowed.
- `label` — the accessible name. Leave it off when the icon only decorates text that already says the same thing.
- `class` — extra classes added to the `<svg>`.

## Example

```tsx
import { Icon, users, alertTriangle, check } from "march/icons";

function TeamStatus(props: { members: number; healthy: boolean }) {
  let $big = false;
  return (
    <p style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
      {/* decorative: the text beside it says it all */}
      <Icon of={users} />
      <span>{props.members} members</span>

      {/* meaningful on its own: give it a name, and tint it through the parent colour */}
      <span style={{ color: props.healthy ? "var(--m-success)" : "var(--m-danger)" }}>
        <Icon of={props.healthy ? check : alertTriangle} label={props.healthy ? "Healthy" : "Needs attention"} size={$big ? "xl" : "lg"} />
      </span>

      <button on:click={() => ($big = !$big)}>Toggle size</button>
    </p>
  );
}
```

## Common mistakes

- Writing `<Icon of="users" />`: `of` takes the icon object, not a name. Use `<Icon name="users" />` from
  `march/icons/packs` for names.
- An icon-only control with no `label` (or no label on its button): screen readers say nothing.
- Setting `fill` or `stroke` colours on the `<svg>` in CSS expecting one colour per shape; set `color` instead.
- Adding a `label` to an icon that sits next to the same words: it is announced twice.
