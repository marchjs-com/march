`Segmented` is a compact single choice drawn as a row of joined buttons, the chosen one raised: List / Grid, Day /
Week / Month, °C / °F, Light / Dark / System. It takes little room and the current choice is visible at a glance, so it
fits toolbars, card headers and chart headers where a RadioGroup would be too tall and a Select would hide the options.
Each segment can carry a text, an icon or both; the chosen segment is marked by a raised fill or by one thumb that
glides from segment to segment.

## When to use

- Two to six short options that switch a view or a unit right away: **Segmented**.
- Options that need a description, a price or more room: **RadioGroup** (try `variant="card"`).
- More options, or long labels: **Select** or **RadioGroup**.
- Several options on at once (bold + italic): toggle **Button**s with `pressed`, or a **ButtonGroup**.
- Switching between panels of content: **Tabs** (they manage the panels and their ARIA).

## How it works

The component runs once and returns a `div` with `role="radiogroup"` holding one `<button role="radio">` per option.
The buttons are redrawn when `options` changes (it may be an accessor).

- **Value.** `bind:value`, a signal, `value` + `onChange`, or an uncontrolled start; default `null`. Clicking a segment
  writes its `value`, with its type kept (a number stays a number). Objects are matched by their JSON.
- **Options.** `["Day", "Week"]`, `"Day, Week"`, or `[{ value, label?, icon?, title?, disabled? }]`. `label` defaults to
  the value; `label: ""` with an `icon` makes an icon-only segment, whose accessible name is its `title`. `title` is
  also the tooltip (say why an option is disabled).
- **Indicator.** `"fill"` (default) raises the chosen segment in place. `"slide"` adds one thumb behind the buttons and
  moves it to the chosen segment with the shared sliding indicator; it measures again when the control is resized or
  the options change, also when segments wrap onto a second line.
- **Keys.** Only the chosen segment (or the first, when nothing is chosen) is in the Tab order. ← → (mirrored right to
  left) and ↑ ↓ move to the next enabled segment and select it, as in any radio group.
- Inside a `<Field>` the group is labelled by the field (`aria-labelledby`) and the first segment takes the field's id.

## Props

- `value` / `bind:value` — the chosen option's value; `onChange(value)` on every choice.
- `options` — see above.
- `indicator` — `"fill"` (default) or `"slide"`.
- `size` — `"md"` (default) or `"sm"` for toolbars and chart headers.
- `disabled` — all segments; `readonly` — shown but not changeable.
- Common control props: `id`, `invalid`, `labelledby`, `aria-label`, `onBlur`, `class` (on the group). Colour comes
  from `m:color`.

## Events

`onChange(value)` after a click, or after an arrow key moves the choice.

## Example

```tsx
import { Segmented } from "march/ui";
import { list, grid, sun, moon, monitor } from "march/icons";

function ProjectsHeader() {
  let $view = "list";
  let $theme = "system";
  return <header class="toolbar">
    <Segmented bind:value={$view} size="sm" aria-label="View" options={[
      { value: "list", label: "", icon: list, title: "List" },   // icon-only: named by title
      { value: "grid", label: "", icon: grid, title: "Grid" },
    ]} />
    <Segmented bind:value={$theme} indicator="slide" aria-label="Theme" options={[
      { value: "light", label: "Light", icon: sun },
      { value: "dark", label: "Dark", icon: moon },
      { value: "system", label: "System", icon: monitor },
    ]} />
    <p>Showing projects as a {$view}</p>
  </header>;
}
```

## Accessibility and keyboard

A `role="radiogroup"` of `role="radio"` buttons with `aria-checked`, named by its Field or `aria-label`. One Tab stop;
arrow keys move and select (← → mirrored in right-to-left pages); disabled segments are skipped. Icon-only segments
need a `title`, which becomes their `aria-label`.

## Common mistakes

- No accessible name: a Segmented in a toolbar has no visible label; give `aria-label`.
- Icon-only segments without `title`: screen readers then announce an unnamed radio.
- Expecting `FormData` to hold the value without `name`: Segmented renders buttons, so only with `name` does a hidden
  input carry the value (as text) into a native form.
- Seven long options: they wrap and become hard to scan; use a Select or RadioGroup.
