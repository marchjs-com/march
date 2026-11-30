`Counter` is an animated number. It starts at a first value, counts up to your target when it scrolls into view, and
glides to every new target afterwards. Big numbers on a landing page ("12,500 teams", "99.9 % uptime", "€48") feel alive
instead of printed. It formats the number with the visitor's language (grouping, decimals, currency, percent, compact
"12K"), and can turn each digit like an odometer.

## When to use

- A headline figure that should animate in or follow a value: **Counter**.
- A whole row of such figures with labels: `StatsBand` (it uses Counter).
- A figure that keeps growing by itself with a live dot ("people online"): `LiveCounter`.
- A number you only want to format, without any animation: the `number` or `compact` pipe (`{$n | number}`).

## How it works

`Counter` runs once and renders `<span class="m-counter">` with an optional prefix, the number and an optional suffix.

- **When it starts.** `start="visible"` (default) waits until at least 40 % of it is on screen, then counts from `from`
  (default 0) to `value`. `start="now"` counts at once. Before it starts it shows `from`.
- **New values.** `value` may be a number or an accessor (`value={$total}`). When it changes, the number glides from where
  it is to the new value (it does not restart from `from`). With `mode="roll"` the digits that change roll.
- **Modes.** `count` (default): the number counts, over `duration` ms (default 1600) with `easing` (default `"expo"`).
  `roll`: each digit turns like an odometer (default 900 ms; digits that do not change stay still). `none`: the value
  changes at once.
- **Formatting.** The text is made by `formatCount` with the current locale: `format` takes `Intl.NumberFormat` options
  (`{ style: "currency", currency: "EUR" }`, `{ style: "percent" }`, `{ notation: "compact" }`), `decimals` fixes the number
  of fraction digits (default 0, so 99.9 shows as "100" unless you set `decimals={1}`). If the language changes, the
  number is reformatted.
- **Reduced motion** shows the final value without counting.
- `prefix` and `suffix` are any content next to the number ("$", "+", " users").
- The animation is cancelled when the component is removed.

## Props

- `value` (required) — target number or accessor.
- `from` — value to count from (default 0).
- `format`, `decimals` — formatting as above.
- `prefix`, `suffix` — content before and after.
- `mode` — `"count"` (default), `"roll"` or `"none"`.
- `duration` — ms (default 1600 for `count`, 900 for `roll`). `easing` — a motion easing name (default `"expo"`).
- `start` — `"visible"` (default) or `"now"`.
- `class` — extra class on the root.

## Example

```tsx
import { Counter } from "march/landing";

function Numbers() {
  let $teams = 12500;
  return <ul class="figures">
    <li>
      <Counter value={$teams} suffix="+" />
      <span>teams</span>
    </li>
    <li>
      {/* 99.9 needs one decimal, otherwise it would round to 100 */}
      <Counter value={99.9} decimals={1} suffix="%" />
      <span>uptime</span>
    </li>
    <li>
      <Counter value={48} format={{ style: "currency", currency: "EUR" }} mode="roll" />
      <span>per month</span>
    </li>
    <li><button on:click={() => { $teams += 250; }}>Add 250 teams</button></li>
  </ul>;
}
```

## Accessibility and keyboard

The moving digits are hidden from assistive technology; a visually hidden copy of the final value is read once, so screen
readers do not announce every step of the count. There is nothing to focus.

## Common mistakes

- Forgetting `decimals`: values are shown with no fraction digits by default.
- Expecting `format` to be a string: it is an options object for `Intl.NumberFormat`.
- Expecting the count to start off screen: with `start="visible"` it waits until the number is seen; use `start="now"`
  for a counter that is already in view or that you want to run immediately.
- Showing the same number in a table row you refresh often: the glide runs on every change; use `mode="none"` there.
