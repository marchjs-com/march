# StageTimer

The timer of a talk, a panel or a workshop on stage. It counts a `duration` down (or up as a stopwatch with laps),
turns to the warning color at `warning` (default 5 minutes left) and to the danger color at `danger` (1 minute); past
the end it counts overtime up in red and pulses. The digits are big and readable; `layout="full"` fills its box (a
stage screen, fullscreen). Start / pause / resume, reset, lap and +1 min are Buttons; the keys work too.

```tsx
<StageTimer duration={20 * 60e3} title="Açılış konuşması" bind:running={$on} onPhase={(p) => p === "overtime" && notify()} />
<StageTimer mode="up" laps layout="full" keys="global" />
<StageTimer duration={45 * 60e3} warning={10 * 60e3} danger={2 * 60e3} step={5 * 60e3} labels={{ add: "+5 dk" }} />
```

## Props

| Prop | |
|---|---|
| `mode` | "down" (default) counts the duration down; "up" is a stopwatch from 0. |
| `duration` | ms (default 20 min); in "up" mode 0 means no limit, a duration gives the phases. |
| `warning` / `danger` | Time left (ms) where the warning / danger phase starts. Default 5 min / 1 min; `false` none. |
| `running` / `setRunning` | Running or not; `bind:running` keeps it in step both ways. |
| `onPhase` | `(phase, left)` on every phase change: normal, warning, danger, overtime. |
| `onLap` / `onReset` | A new lap `{ n, at, split }`; after a reset. |
| `step` | What +1 min adds (ms, default 60 000); `false` hides the button. |
| `laps` | The lap button and list. Default true. |
| `controls` | The buttons. Default true. |
| `keys` | "self" (default: while the timer has focus), "global" (anywhere outside fields) or `false`. |
| `layout` | "card" (default) or "full" (fills its box, digits as big as the width allows). |
| `title` | A heading above the digits. |
| `format` | `(ms, phase) => text` for the time. Default m:ss, h:mm:ss from an hour, "+" in overtime. |
| `labels` | Your own texts: name, start, pause, resume, reset, lap, add, laps, overtime. |
| `now` | The clock, `() => epoch ms` (default Date.now). |
| `motion` | `false` / "none": no motion. An object turns parts off: `digits`, `phase`, `pulse`, `laps`. |
| `class` | Extra classes on the root. |

Class hooks: `m-stage`, `m-stage-<phase>`, `m-stage-<layout>`, `is-running`, `m-stage-title`, `m-stage-display`,
`m-stage-digits`, `m-stage-halo`, `m-stage-bar`, `m-stage-fill`, `m-stage-controls`, `m-stage-toggle`, `m-stage-lap`,
`m-stage-add`, `m-stage-reset`, `m-stage-laps`, `m-stage-lap-row`. The phase color: `--m-stage-tone`.

## Keyboard

| Key | |
|---|---|
| Space | Start / pause / resume (on a focused button Space presses that button) |
| R | Reset |
| L | Lap (while running) |
| + | Add the step |

The buttons carry the keys in their hint and in `aria-keyshortcuts`. Keys never fire inside a field or with Ctrl / ⌘ /
Alt.

## Accessibility

- The root is a named `section`; the digits are `role="timer"` named "<name>: 12:34". The rolling digits are hidden.
- Phase changes are said once in a polite live region ("5 minutes left", "1 minute left", "Overtime"), never every second.
- The phase is told by the digits, the bar and the words, not only by the color.

## Motion

- The changed digits roll (down while counting down, up in overtime and as a stopwatch).
- A phase change pops the digits and flashes the halo; overtime pulses the halo while running; a new lap rises in.
- All on the motion engine; reduced motion or `motion={false}`: no motion and no pulse.
