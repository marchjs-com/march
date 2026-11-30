`Divider` draws a thin line that separates content: between sections of a page or a menu, between groups of fields, or
between items in a row. It comes in three forms: a plain horizontal rule, a horizontal rule with a short label in the
middle (the "or" between "Sign in with Google" and the email form), and a vertical line for inline separators (between
buttons in a toolbar, between links in a footer). The line uses the theme's border colour and width.

## When to use

- A visual break between two blocks that belong to the same surface: **Divider**.
- Separating whole areas with a title: a section heading, **SectionLabel** or a **Card** usually reads better than a
  line.
- Space alone is enough: increase the `gap` of the surrounding **Stack** instead of adding lines everywhere.

## How it works

`Divider` runs once and picks the element by its props, so `label` and `vertical` decide the form at creation:

- no props: an `<hr class="m-divider">` with a top border and a vertical margin of 1rem;
- `label`: a `<div class="m-divider m-divider-label" role="separator">` with the text in a `<span>` between two lines
  that share the remaining width; the text is small and muted;
- `vertical`: a `<span class="m-divider m-divider-v" role="separator" aria-orientation="vertical">`, an inline block
  that stretches to the height of its flex row, with 0.5rem of space on each side.

The label text and `class` are bindings and may change later; `label` takes precedence over `vertical` when both are
given.

## Props

- `label` — text in the middle of a horizontal line (`"or"`, `"Today"`). A string or an accessor.
- `vertical` — `true` for a vertical separator between inline items. Use it inside a row (a row **Stack**, a
  **Toolbar**), where it can stretch.
- `class` — extra class on the line, e.g. to change its margin.

## Example

```tsx
import { Divider, Stack, Button, TextInput, Field } from "march/ui";

function SignIn(props: { google: () => void; email: (address: string) => void }) {
  let $address = "";
  return <Stack gap={4}>
    <Button block on:click={props.google}>Continue with Google</Button>
    {/* a labelled rule: "or" sits in the middle */}
    <Divider label="or" />
    <Field label="Email"><TextInput bind:value={$address} type="email" /></Field>
    <Button variant="primary" block on:click={() => props.email($address)}>Send a sign-in link</Button>
    <Stack direction="row" gap={0} justify="center">
      <Button variant="link">Privacy</Button>
      <Divider vertical />
      <Button variant="link">Terms</Button>
    </Stack>
  </Stack>;
}
```

## Accessibility and keyboard

The plain form is a native `<hr>`, which assistive technology already announces as a separator. The labelled and
vertical forms carry `role="separator"`; the vertical one also says `aria-orientation="vertical"`. A labelled divider's
text is read as part of the separator. Dividers are not focusable and have no keyboard behaviour.

## Common mistakes

- A vertical divider outside a flex row: it has no height to stretch to and disappears. Put it in a row Stack or a
  Toolbar.
- Toggling `vertical` or adding `label` later with a signal: the form is chosen once. Render two dividers with `<If>`.
- Using dividers to fake spacing in a list of cards: the borders double up with the cards' own; use the gap.
