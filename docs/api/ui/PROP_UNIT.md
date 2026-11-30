`PROP_UNIT` maps each animated property of a `KeyframeTimeline` to the unit written after its value. The entries are:
`x` and `y` are `"px"`, `scale` is `"×"`, `rotate` is `"°"` and `opacity` is `""` (a plain number, so no unit is shown).

## Who uses it

`KeyframeTimeline` uses it for the label of the inspector's value field, which reads like "Value (x, px)" or "Value
(opacity)". It is exported so that your own views of a timeline model (a list of tracks, a tooltip on a keyframe, an
export summary) print values the same way the editor does.

Note that the table is only for display. The numbers in the model carry no unit: `rotate` is in degrees and `x` / `y`
in pixels because the engine code that `timelineCode` writes and the preview stage both read them that way.

## Example

```ts
import { PROP_UNIT, type TimelineModel } from "march/ui";

// "logo x: -120px → 0px", "logo opacity: 0 → 1"
function describe(model: TimelineModel): string[] {
  return model.tracks.map((tr) => {
    const unit = PROP_UNIT[tr.prop];
    const first = tr.keys[0];
    const last = tr.keys[tr.keys.length - 1];
    return `${tr.target} ${tr.prop}: ${first?.value}${unit} → ${last?.value}${unit}`;
  });
}
```

## Pitfalls

- An empty string for `opacity` is intended; do not treat it as a missing entry.
- The symbols are typographic (`×`, `°`), not CSS units. Do not paste them into a style value; the preview stage turns the numbers
  into CSS itself (`targetVars`).
- It is not translated; if you show units in another script, map them yourself.
