`shapesFor(variant, kind)` answers one question for a checkbox or radio group: "which `shape` values would actually look
different with this `variant`?". The choice controls (`Checkbox`, `CheckboxGroup`, `RadioGroup`) accept `variant`,
`size` and `shape`, but not every combination does something; this helper lists the shapes that have a visible effect, so
a settings panel can offer only those.

## When to use

- You build a picker for the choice-control look (a playground, a theme editor, a "choose your style" page) and want to
  disable the shape options that would do nothing.
- You only use the controls: you do not need it. Pass `shape` and the control applies it where it matters and ignores it
  elsewhere.
- Deciding sizes or variants: those always apply; this helper is only about `shape`.

## How it works

It is a pure function over two inputs, with no signals or DOM:

| Situation | Returned shapes |
|---|---|
| `variant` is `"card"` | `["square", "rounded"]` (a card is never round) |
| `kind` is `"radio"` and the variant is `classic`, `soft` or unset | `[]` (a radio's box is always round, so shape changes nothing) |
| everything else (checkboxes; radios with `chip`, `toggle`, `segmented`) | `["square", "rounded", "circle"]` |

The shapes mean: `square` sharp corners, `rounded` softly rounded corners (the default for most variants), `circle`
fully round ends: a pill for `chip`, round buttons for `toggle` / `segmented`, a round box for a checkbox. `chip` has
`circle` as its default shape; every other variant defaults to `rounded`.

## Parameters

- `variant` — `"classic" | "soft" | "chip" | "card" | "toggle" | "segmented"`, or `undefined` (the default look,
  `"classic"`).
- `kind` — `"checkbox"` or `"radio"`.

## Returns

An array of `"square" | "rounded" | "circle"`; empty when the shape has no effect.

## Example

```tsx
import { shapesFor, Segmented, CheckboxGroup, type ChoiceVariant, type ChoiceShape } from "march/ui";

export function LookPicker() {
  let $variant: ChoiceVariant = "classic";
  let $shape: ChoiceShape = "rounded";
  const allowed = () => shapesFor($variant, "checkbox");

  return <div>
    <Segmented bind:value={$variant} options={["classic", "soft", "chip", "card", "toggle"]} />
    {/* only the shapes that change something are offered */}
    <Segmented bind:value={$shape} options={allowed().map((s) => ({ value: s, label: s }))} />
    <CheckboxGroup variant={$variant} shape={$shape} options={["Email", "SMS", "Push"]} />
  </div>;
}
```

## Common mistakes

- Treating an empty array as an error: for radios with the classic or soft look it is the correct answer.
- Keeping a stale shape: when the variant changes, the chosen shape may no longer be in the list; fall back to the first
  entry (or `"rounded"`).
- Reading the variant once (`shapesFor($variant, …)` outside a function): the result does not update; call it inside a
  function so it follows the signal.
