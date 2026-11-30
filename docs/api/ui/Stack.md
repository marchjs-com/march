`Stack` places its children one after another, either one under the other (a column, the default) or side by side (a
row), with an even gap between them taken from the theme's spacing scale. It is the everyday layout box of March: a
form's fields, a card's lines, a row of buttons, a title with its actions. It is a flex container with a few named
choices, so you do not write `display: flex` and `gap` by hand for each of them.

## When to use

- Items in one direction with equal spacing: **Stack**.
- Items in rows **and** columns (cards, tiles, a gallery): **Grid**.
- A bar of controls with a start and an end group and the `toolbar` role: **Toolbar**.
- Pushing the rest of a row to the far end (title left, actions right): a row Stack with `justify="between"`, or a
  **Spacer** between the two parts.
- A one-off spacing or padding tweak on any element: the `sx` prop (`sx={{ gap: 2, p: 3 }}`).

## How it works

`Stack` runs once and returns one element (a `<div>` unless `as` says otherwise) with the class `m-stack` and token
classes for the choices: `m-stack-row`, `m-gap-<n>`, `m-stack-wrap`, `m-align-<x>`, `m-justify-<x>`. The class is a
binding, so `direction`, `gap`, `wrap`, `align`, `justify` and `class` may change later (from a signal) and only the
class list updates; `as` is read once. A column stretches its children to its width (flex's default); a row centres
them vertically unless you give `align`. Any other prop (`id`, `role`, `aria-*`, `data-*`, `onClick`, `style`) is
passed to the element.

## Props

- `direction` — `"column"` (default) or `"row"`.
- `gap` — a spacing token step from 0 to 8: 0 = none, 1 = 0.25rem, 2 = 0.5rem, 3 = 0.75rem (default), 4 = 1rem,
  5 = 1.5rem, 6 = 2rem, 7 = 3rem, 8 = 4rem.
- `align` — placement across the axis (`align-items`): `"start"`, `"center"`, `"end"`, `"stretch"`, `"baseline"`.
  Rows default to `"center"`, columns to stretch.
- `justify` — placement along the axis (`justify-content`): `"start"`, `"center"`, `"end"`, `"between"` (first item at
  the start, last at the end, the rest spread).
- `wrap` — `true` lets a row continue on the next line when it runs out of room.
- `as` — the tag to render (`"section"`, `"ul"`, `"nav"`, `"form"`). Default `"div"`.
- `class` — extra classes on the root (`.m-stack`).
- `children` — the items.

## Example

```tsx
import { Stack, Button, TextInput, Field } from "march/ui";

function ProfileForm(props: { save: (name: string) => Promise<void> }) {
  let $name = "";
  let $busy = false;
  const save = async () => { $busy = true; try { await props.save($name); } finally { $busy = false; } };
  // a form: fields under each other, buttons in a row at the end
  return <Stack as="form" gap={4} onSubmit={(e: Event) => { e.preventDefault(); void save(); }}>
    <Field label="Display name"><TextInput bind:value={$name} /></Field>
    <Stack direction="row" gap={2} justify="end" wrap>
      <Button type="reset">Reset</Button>
      <Button type="submit" variant="primary" loading={$busy}>Save</Button>
    </Stack>
  </Stack>;
}
```

## Accessibility and keyboard

A Stack adds no role and no keyboard behaviour: it only places things. Give it meaning with `as` (`"ul"` with `<li>`
children for a list, `"nav"` with an `aria-label` for navigation, `"section"` with a heading). Visual order and reading
order are the same, because it never reorders the children.

## Common mistakes

- Mixing up the two axes: `align="between"` spreads the lines of a wrapping row (`align-content: space-between`),
  `justify="stretch"` makes every item grow to share the free space, and `justify="baseline"` packs the items at the
  start. For spreading items along the axis use `justify="between"`; for aligning them across it use `align`.
- Passing a CSS length to `gap` (`gap="12px"`): it takes a token step 0–8; use `sx` or `style` for an exact length.
- Nesting many Stacks to build a two-dimensional layout: a **Grid** keeps the columns aligned.
- Wrapping each child in an extra `<div>` for spacing: the gap already spaces them; margins on the children add to it.
