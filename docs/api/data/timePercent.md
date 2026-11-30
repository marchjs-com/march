`timePercent(ms, duration)` turns a moment on a timeline into a CSS percentage string: where `ms` sits on a ruler that
is `duration` ms long. `TimeRuler` places every tick and its playhead with it, so anything you draw under the ruler
(keyframes, clips, the spans of a trace, markers) lines up exactly when you place it with the same function.

## When to use

- Positioning or sizing elements under a `TimeRuler` (`inset-inline-start`, `inline-size`).
- Any horizontal time bar where the position is a share of a total duration (a progress marker in a video track).
- Not for dates on a calendar axis (use a chart's time scale or Gantt), and not for a numeric value without CSS (use
  `ms / duration` directly).

## Parameters

- `ms` — the time to place, in milliseconds.
- `duration` — the total time the ruler spans, in milliseconds.

## Returns

A string like `"25%"`: `ms / duration × 100`, clamped to 0…100, with a `%` sign. Times before 0 give `"0%"`, times
past the end give `"100%"`, and a `duration` of 0 or less gives `"0%"` (no division by zero). The number is not
rounded, so it may have many decimals; browsers accept that.

## Example

```tsx
import { For } from "march";
import { TimeRuler, timePercent } from "march/data";

type Clip = { id: string; start: number; end: number; name: string };

function Track(props: { clips: Clip[]; duration: number; now: number }) {
  return <div class="timeline">
    <TimeRuler duration={props.duration} value={props.now} />
    <div class="lane">
      <For each={props.clips} key="id">{(clip) =>
        // start position and width share the ruler's scale
        <div class="clip" style={{
          "inset-inline-start": timePercent(clip().start, props.duration),
          "inline-size": timePercent(clip().end - clip().start, props.duration),
        }}>{clip().name}</div>
      }</For>
    </div>
  </div>;
}

timePercent(500, 2000);  // "25%"
timePercent(3000, 2000); // "100%" (clamped)
timePercent(10, 0);      // "0%"
```

## Common mistakes

- Using it for a width that starts before 0 or runs past the end: the result is clamped, so a clip that starts at −200
  ms still gets its full width. Clip the times first if they can leave the range.
- Mixing units: both arguments must be milliseconds, like everything in TimeRuler.
- Using `left` in a layout that must work right to left: `inset-inline-start` mirrors with the ruler, `left` does not.
