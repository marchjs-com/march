`Stopwatch` is a working chronograph: a dial with a seconds hand that sweeps once a minute, a small 30-minute
sub-dial, a digital readout (`00:12.34`), Start / Stop, Lap and Reset buttons, and a list of laps with the fastest and
the slowest marked. It is meant for things people time by hand: a workout interval, a presentation, a speed run, a lab
step. It measures real time with `performance.now()`, so slowing or pausing animations never changes the time shown;
the hands only display it. On Reset the hands fly back to zero on a spring, the short way round.

## When to use

- People start, stop and take laps themselves: **Stopwatch**.
- Showing the time of day on a dial: **AnalogClock** (or **FlipClock** for digits).
- A value on a dial that is not time (speed, load): **Gauge** (Stopwatch is built from two Gauges).
- A duration that only needs to be shown as text (a call length, a video time): format the number yourself and
  write it in JSX; a whole dial is too much.

## How it works

The component keeps three pieces of state: the time banked from earlier runs, the start of the current run, and the
laps. The elapsed time is `banked + (now − start)` while running. A "beat" signal makes the readout and the hands
re-read the clock:

- While running and visible on screen, the beat ticks on every frame of the motion engine, so the seconds hand sweeps
  smoothly. With `motion={false}` / `"none"` or reduced motion it ticks ten times a second instead (the hands step).
  When the stopwatch is scrolled out of view, the beat stops; the time keeps being measured, so nothing is lost.
- The main dial is a `Gauge` with a wrapping 60-second scale; the sub-dial is a small Gauge placed on its face, its
  hand making one turn per 30 minutes. The readout sits in the Gauge's readout window; the controls are `Button`s.
- The first button reads Start, then Stop while running, then Resume once there is time banked. The second button is
  Lap while running and Reset while stopped (disabled at zero).
- `running` lets you drive it from outside: when it becomes `true` the stopwatch starts, when it becomes `false` it
  stops. The buttons keep working; the prop does not fight them (it only acts when its own value changes).
- The timer and the visibility observer belong to the component's owner and stop when it is removed.

## Props

- `running` — start (`true`) or stop (`false`) from outside; a live value. Unset: only the buttons control it.
- `decimals` — fraction digits of the seconds in the readout and the lap list, 0–3. Default 2 (`00:12.34`).
- `subDial` — the 30-minute sub-dial. Default `true`. Reactive.
- `texts` — button texts and lap names: `{ start, stop, resume, lap, reset, lapName: (n) => text }`. Defaults are the
  translated "Start", "Stop", "Resume", "Lap", "Reset" and "Lap 3".
- `label` — accessible name of the group. Default "Stopwatch".
- `size` — width of the dial in px. Default 240.
- `color` — theme colour token of both hands. Default `"danger"`.
- `parts` — turn parts on or off: `face`, `ticks`, `numbers`, `subDial`, `readout`, `glass`, `controls`, `laps`
  (all on by default). `parts={{ controls: false }}` with `running` makes a display-only stopwatch.
- `motion` — `false` or `"none"`: the hands step ten times a second and jump back on Reset (as with reduced motion).
- `class` — extra classes on the root (`m-stopwatch`, plus `is-running` while running).

## Events

- `onStart(elapsed)` — started or resumed; `elapsed` is the ms banked before this run (0 on a fresh start).
- `onStop(elapsed)` — stopped; the total ms so far.
- `onLap(lap, laps)` — a lap was taken: `lap` is `{ lap, total }` in ms (this lap's own time and the total at its
  end), `laps` the whole list.
- `onReset()` — back to zero; the laps are cleared.

## Example

```tsx
import { Stopwatch, type StopwatchLap } from "march/data";

function IntervalTraining(props: { save: (laps: readonly StopwatchLap[]) => void }) {
  let $best = 0;
  let $laps: readonly StopwatchLap[] = [];
  return <section>
    <Stopwatch
      decimals={1}
      texts={{ start: "Go", lapName: (n) => `Round ${n}` }}
      // keep the fastest lap in a signal and store all laps on stop
      onLap={(lap, laps) => { $laps = laps; $best = Math.min(...laps.map((l) => l.lap)); }}
      onStop={() => props.save($laps)}
      onReset={() => { $best = 0; $laps = []; }}
    />
    <p>Fastest round: {($best / 1000).toFixed(1)} s</p>
  </section>;
}

// display only: the app decides when it runs (a quiz timer)
function QuizClock(props: { active: boolean }) {
  return <Stopwatch running={props.active} size={160} subDial={false} parts={{ controls: false, laps: false }} />;
}
```

## Accessibility and keyboard

The stopwatch is a `role="group"` named by `label`. The buttons are real Buttons (Tab, Enter, Space) and their text
says what they do now (Start, Stop, Resume, Lap, Reset). The dial is hidden from screen readers; a hidden
`role="timer"` text holds the time to the whole second (a timer is read when visited, not announced every second).
The lap list is a polite live region named "Laps", so a new lap is announced; newest laps come first.

## Common mistakes

- Using `setInterval` and a counter signal to build a stopwatch: timers drift and pause in background tabs; this one
  measures real time.
- Expecting `running={true}` to keep it running after the Stop button: the button wins; set `parts={{ controls:
  false }}` if only the app may control it.
- Reading `onStart`'s argument as the start time: it is the time already banked (ms), not a timestamp.
- Passing `decimals={4}`: it is clamped to 3.
- Giving `color` a CSS colour (`"#f00"`): it expects a theme colour token (`"danger"`, `"brand-blue"`).
