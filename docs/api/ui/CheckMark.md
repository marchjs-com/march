`CheckMark` is the small yes / no / partly mark you see in comparison tables, plan feature lists and checklists: a ✓
for yes, a ✕ for no and a – for partly. Each mark carries the word a screen reader should say ("Yes", "No", "Partly"),
so the meaning never rests on the shape or the colour alone. The word is visually hidden by default and can be shown
beside the mark with `text`. The colour follows the value (green, red, amber from the theme's success, danger and warn
tokens), and when the value changes the glyph can animate from one to the other.

## When to use

- A read-only yes / no / partly answer in a table cell or a list: **CheckMark**.
- Something the person can switch on and off: **Checkbox** or **Toggle** (from `march/forms`). A CheckMark is not
  interactive.
- A state shown as a coloured dot (online, live, unsaved): **StatusDot**.
- A word with a background ("Included", "Beta"): **Badge**.
- The done mark of a step in a wizard or a timeline: CheckMark with `variant="bare"`, which takes the colour and the
  text size of the element around it.

## How it works

`CheckMark` runs once and returns a `<span class="m-checkmark">`. Inside it are a glyph holder (`.m-checkmark-icon`,
always `aria-hidden`) and, unless the label is switched off, a span with the word.

- `value`, `labels`, `label`, `text`, `variant` and `size` may all be signals or accessors; the classes, the glyph and
  the word follow them. The root carries `is-yes`, `is-no` or `is-partial`, which set the colour.
- `value` other than `false` and `"partial"` counts as yes, so `<CheckMark />` with no value shows ✓.
- The word is chosen in this order: `label` (for the current value), then `labels[yes|no|partial]`, then the
  translated "Yes" / "No" / "Partly". `label={false}` removes the word and puts `aria-hidden="true"` on the whole mark.
- When the value changes, the glyph is redrawn. Without `motion` it is swapped at once. With `motion` the old glyph
  gets `is-leaving` and stays while the new one arrives in the same grid cell. The motion engine (and the stroke helper
  for `"draw"`) is loaded the first time a transition plays, so a mark that never changes costs nothing extra. With
  reduced motion the glyph is swapped at once.
- Attributes it does not know (`id`, `title`, `data-*`) are passed to the root span.

## Props

- `value` — `true` (✓, default), `false` (✕) or `"partial"` (–). Value or accessor.
- `labels` — `{ yes, no, partial }`: your words per value ("Included" / "Not included"). Missing keys keep the default.
- `label` — the word for the current value; wins over `labels`. `false`: no word, the mark is decoration.
- `text` — `true` shows the word next to the mark (small text); default `false` keeps it for screen readers only.
- `icons` — `{ yes, no, partial }`: your own glyph per value: an icon object from `march/icons`, text (an emoji) or a
  node. `false` for a value draws no glyph for it.
- `variant` — `"plain"` (default): the glyph alone in the value's colour. `"soft"`: the glyph on a tinted disc.
  `"solid"`: the glyph on a filled disc. `"bare"`: the glyph alone, in the colour and at the font size of its parent.
- `size` — `"sm"` (14px glyph), `"md"` (16px, default) or `"lg"` (20px). The discs add room around the glyph.
- `motion` — the transition when the value changes: `"flip"` (the glyphs turn into each other), `"fade"`
  (cross-fade), `"pop"` (the new one pops in with a spring), `"draw"` (the new glyph's strokes are drawn; a glyph
  without strokes fades in), or your own function `(next, prev, { from, to }) => …`: `next` is the arriving glyph,
  `prev` the leaving one, removed when the promise you return settles. `"none"` / `false` / unset: no transition.
- `class` — extra classes on the root.
- `m:color` (common prop) — one theme colour for every value instead of green / red / amber.

## Example

```tsx
import { CheckMark, Button } from "march/ui";

const plans = [
  { name: "Free", sso: false, api: "partial", support: true },
  { name: "Team", sso: true, api: true, support: true },
];

function PlanTable() {
  let $autosave = false;
  return <div>
    <table>
      <thead><tr><th>Plan</th><th>SSO</th><th>API</th><th>Support</th></tr></thead>
      <tbody>
        <For each={plans} key="name">{(p) =>
          <tr>
            <td>{p().name}</td>
            {/* screen readers hear "Not included" instead of "No" */}
            <td><CheckMark value={p().sso} labels={{ no: "Not included" }} /></td>
            <td><CheckMark value={p().api} labels={{ partial: "Read-only API" }} /></td>
            <td><CheckMark value={p().support} variant="soft" /></td>
          </tr>}
        </For>
      </tbody>
    </table>
    {/* the word is visible here, and the glyph flips when the signal changes */}
    <Button variant="ghost" on:click={() => { $autosave = !$autosave; }}>
      <CheckMark value={$autosave} text motion="flip" labels={{ yes: "Autosave on", no: "Autosave off" }} />
    </Button>
  </div>;
}
```

## Accessibility and keyboard

The glyph is always hidden from assistive technology; the word is what is read, so the meaning is never colour or
shape alone. Use `labels` to make the word fit the column ("Included" reads better than "Yes" in a feature table).
`label={false}` hides the whole mark: use it only when the text right next to it already says the same. The mark is not
focusable and has no keyboard behaviour; put it inside a real control when it must be pressed.

## Common mistakes

- Using CheckMark as a checkbox: it does not react to clicks or keys. Use Checkbox or Toggle for input.
- Writing `color="primary"`: CheckMark has no `color` prop and drops it. Use `m:color="primary"`.
- Hiding the word with `label={false}` in a table cell: the cell then reads as empty. Keep the word, or change it with
  `labels`.
- Passing `value="no"` or `value={0}`: only `false` means no and only `"partial"` means partly; everything else is yes.
