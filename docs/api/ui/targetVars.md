`targetVars(values)` turns the sampled values of one target (one entry of what `sample` returns) into the CSS custom
properties the timeline's preview elements are styled with. It fills in the neutral value for anything missing, rounds
to three decimals, and returns strings, ready for `setStyle` or an element's `style`.

| Key | Property | Neutral value |
|---|---|---|
| `--m-kt-x` | `x` (px) | `0` |
| `--m-kt-y` | `y` (px) | `0` |
| `--m-kt-s` | `scale` | `1` |
| `--m-kt-r` | `rotate` (deg) | `0` |
| `--m-kt-o` | `opacity` | `1` |

## Who uses it

`KeyframeTimeline` calls it for every preview element on every frame. The stylesheet class `.m-kt-actor` reads the
variables and turns them into `translate`, `scale`, `rotate` and `opacity`. When you pass `renderTarget` to the
component, your element gets that class, so it moves with no more work. Use `targetVars` yourself when you play a
model on elements of your own that you style with the same variables, or when you want the numbers as CSS in a test.

## Example

```ts
import { sample, targetVars, type TimelineModel } from "march/ui";

function paintFrame(model: TimelineModel, ms: number, els: Record<string, HTMLElement>) {
  const values = sample(model, ms);
  for (const [name, el] of Object.entries(els)) {
    const vars = targetVars(values[name] ?? {});
    for (const [prop, v] of Object.entries(vars)) el.style.setProperty(prop, v);
  }
}
```

## Pitfalls

- The variables are plain numbers without units; the unit (`px`, `deg`) comes from the CSS that reads them. They only do
  something on elements that have the `m-kt-actor` styles (or CSS of your own that reads them).
- Passing `{}` is fine and gives the neutral look; it does not throw.
- `rotate` is in degrees and `opacity` is not clamped to 0..1 here.
