`IconTile` puts an icon inside a small tinted, rounded square (or circle). It is the coloured lead you see at the
start of a feature card, a settings row, an empty state or a node in a flow diagram: the icon says what the thing is,
the tint groups it with others of its kind. The tint is one of nine named tones or, through `m:color`, any theme
colour token, in a soft, outline or solid style.

## When to use

- A decorative or labelled icon that needs a coloured ground: **IconTile**.
- An icon on its own, inline with text: **Icon** (from `march/icons`).
- A person or an organisation: **Avatar** (initials or a picture).
- A pressable icon: **IconButton**. A status colour with no icon: **StatusDot** or **Badge**.

## How it works

`IconTile` runs once and returns a `<span class="m-icon-tile">`. Inside it draws `icon` (an icon object, an icon
name or a node); if `icon` is not given it draws the children instead, so you can put a letter, an emoji or your own
SVG there. Every prop except `icon` may be a signal: the classes for tone, size, variant and shape update in place.

Without `label` the tile is decorative: `aria-hidden="true"`, because the text next to it already names the thing.
With `label` it becomes `role="img"` with that name.

## Props

- `icon` — the icon to draw: an icon from `march/icons`, an icon name (`"lucide:bell"`), or a node.
- `tone` — the tint: `"primary"` (default), `"neutral"`, `"success"`, `"warn"`, `"danger"`, `"info"`, `"violet"`,
  `"pink"` or `"teal"`. For any other theme colour token, use the common prop `m:color="brand-orange"`.
- `variant` — `"soft"` (default, a tinted ground with the icon in the tone), `"outline"` (the surface colour with a thin
  neutral frame, the icon in the tone) or `"solid"` (filled with the tone, icon in the contrasting colour).
- `size` — `"sm"`, `"md"` (default) or `"lg"`.
- `shape` — `"square"` (default, rounded corners) or `"round"`.
- `label` — accessible name; without it the tile is hidden from screen readers.
- `children` — your own content, used when `icon` is not given.
- `class` — extra classes.

## Example

```tsx
import { IconTile } from "march/data";
import { For } from "march";
import { shield, bell, creditCard } from "march/icons";

const sections = [
  { id: "security", title: "Security", text: "Password, two-step sign-in", icon: shield, tone: "success" },
  { id: "alerts", title: "Notifications", text: "Email and push", icon: bell, tone: "warn" },
  { id: "billing", title: "Billing", text: "Plan and invoices", icon: creditCard, tone: "violet" },
] as const;

function SettingsIndex() {
  return <ul class="settings">
    <For each={sections} key="id">{(s) => <li>
      {/* decorative: the title next to it names the section */}
      <IconTile icon={s().icon} tone={s().tone} />
      <div><strong>{s().title}</strong><p>{s().text}</p></div>
    </li>}</For>
  </ul>;
}
```

## Accessibility and keyboard

Decorative by default (`aria-hidden`), which is right whenever visible text names the same thing. Give `label` when
the tile stands alone and carries meaning ("Verified"). The tile is not focusable and has no keyboard interaction;
wrap it in a Button or a link if it must act. Colours come from theme tokens, so contrast follows the theme.

## Common mistakes

- Giving both `icon` and children: the children are ignored while `icon` is set.
- Adding `label` to every tile in a list that already has titles: screen readers then read each item twice.
- Passing a colour token to `tone` (`tone="brand-orange"`): `tone` takes the nine names; use `m:color` for tokens.
- Putting `onClick` on the tile: IconTile does not pass unknown props to its element, so nothing happens (and a
  `<span>` would not be reachable by keyboard anyway). Use IconButton.
