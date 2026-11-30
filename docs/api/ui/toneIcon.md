`toneIcon(tone)` returns the icon that belongs to a message tone: `info` → the info circle, `success` → a check in a
circle, `warn` → a warning triangle, `danger` → an alert circle, `neutral` → the info circle. Any other value
(`undefined`, `null`, `"primary"`, a typo) falls back to the info circle, so it never returns nothing. It is the table
`Alert` uses for its default icon, and therefore also what toasts show, since a toast is a raised Alert.

## When to use

Use it when you build your own message-like component (a banner, an inline field hint, a status row in a log) and it
should show the same icon as an Alert of the same tone. Then a "warn" looks the same everywhere in the app. For an
ordinary message just use `Alert` (it calls `toneIcon` for you); to show a specific icon, import it from
`march/icons` directly.

## Parameters

- `tone` — `"info"`, `"success"`, `"warn"`, `"danger"` or `"neutral"`; `null` / `undefined` mean `"info"`.

## Returns

An `IconDef`: the icon's data (not a DOM node). Draw it with `<Icon of={…} />` from `march/icons`, or pass it to any
prop that takes an icon (`icon={toneIcon("warn")}` on a Button, a Badge, an IconTile…). Call it again when the tone
changes; the function itself is not reactive.

## Example

```tsx
import { toneIcon } from "march/ui";
import { Icon } from "march/icons";

type Level = "info" | "warn" | "danger";

function LogRow(props: { level: Level; text: string }) {
  // the same icon an Alert of this tone shows; props.level is read inside JSX, so it stays live
  return <li class={`log-row log-${props.level}`}>
    <Icon of={toneIcon(props.level)} label={props.level} />
    <span>{props.text}</span>
  </li>;
}
```

## Common mistakes

- Expecting a colour: `toneIcon` returns only the shape. Colour the icon with your own CSS or a theme token.
- Passing `"primary"` and expecting a different icon: tones outside the five fall back to the info circle.
