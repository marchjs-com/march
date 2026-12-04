# Pomodoro

A focus timer in the Pomodoro rhythm: focus, a short break, and after every `longEvery` focus sessions a long break.
One large ring (ProgressRing) runs down with the time left, the time rolls digit by digit in the middle, the session
dots under it fill as focus sessions end. A phase change morphs the ring: it dips, loses its colour and comes back in the
next phase's colour, and the whole timer (chips, dots, main button) follows. Running breaks breathe gently. Sound and
notifications are yours: `onAlert(phase, next)` is the moment for them (March ships no audio).

```tsx
let $task = ""
let $today = 0                       // ms of focus today: keep it per day (store, server…)
<Pomodoro bind:task={$task} bind:focusToday={$today} autoStartBreaks onAlert={(p) => chime.play()} />
<Pomodoro focus={50} shortBreak={10} longBreak={30} longEvery={3} colors={{ focus: "brand-purple" }} ring="elapsed" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `focus` / `shortBreak` / `longBreak` | minutes / accessor | 25 / 5 / 15 | phase lengths (fractions work: 0.5 = 30 s) |
| `longEvery` | number | 4 | a long break after every N focus sessions; also the number of dots |
| `autoStartBreaks` / `autoStartFocus` | boolean | false | the next phase starts by itself |
| `phase` (`bind:phase`) | `"focus"` `"shortBreak"` `"longBreak"` | `"focus"` | the current phase; setting it stops and fills the timer |
| `task` (`bind:task`) | string | `""` | the task field's text |
| `taskField` | boolean | true | `false` hides the task field |
| `focusToday` (`bind:focusToday`) | ms | 0 | the day's focus time; running focus adds to it every second |
| `showToday` | boolean | true | `false` hides the day's total |
| `ring` | `"remaining"` `"elapsed"` | `"remaining"` | the ring runs down or fills up |
| `size` / `thickness` | px | 260 / 14 | ring diameter (the face shrinks to fit narrow screens) and thickness |
| `colors` | `{ focus?, shortBreak?, longBreak? }` colour tokens | orange / green / blue | phase colours |
| `labels` | `PomodoroLabels` | translated | `focus`, `shortBreak`, `longBreak`, `start`, `pause`, `resume`, `skip`, `reset`, `phases`, `task`, `taskPlaceholder`, `today`, `sessions(done, of)`, `started(name)` |
| `keys` | `true` `"global"` `false` | `true` | Space / S while the focus is inside, anywhere on the page, or none |
| `motion` | `false` / `{ morph, breathe, digits, duration }` | all on | each part on, off or your keyframes (`morph`, `breathe` take `play()` frames) |
| `onPhase` | `(phase, info) => void` | | a new phase began; `info: { from, round, skipped, auto }` |
| `onComplete` | `(phase, info) => void` | | a phase ran out (not on skip) |
| `onAlert` | `(phase, next) => void` | | the moment for your sound / notification |
| `onStart` / `onPause` | `(phase)` / `(phase, leftMs)` | | the timer started / paused |
| `class` | class value | | |

Reset fills the current phase again; a second press on a full, stopped timer also clears the session dots. Skip ends
the phase at once and counts it for the cycle (no `onComplete` / `onAlert`). The parts are `m-pomodoro-*` classes:
`phases`, `face`, `halo`, `ring`, `center`, `phase`, `time`, `dots`, `controls`, `toggle`, `reset`, `skip`, `task`, `today`.

## Accessibility

- The root is a `group` named "Pomodoro timer". The time is a `role="timer"` (not announced every second) named
  "Focus: 24:13"; the ring is decoration (the time says the same).
- A phase change is announced in a polite live region ("Short break started"). The dots are an image named
  "2 of 4 sessions done".
- Keys: Space starts / pauses (Space on a button presses that button), S skips; never while typing in the task field.
  `keys="global"` listens on the whole page. The main button carries `aria-keyshortcuts`.

## Motion

On the motion engine (`play`): the morph on a phase change (ring and halo, ~680 ms), the breathing of a running break
(endless, back and forth) and the rolling digits (`motion/digits`, loaded on first use). `motion={false}` or reduced
motion: the colour just changes, nothing breathes, the time is plain text. Global speed and "pause all" apply.
