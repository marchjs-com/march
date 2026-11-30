`Gantt` shows a project as a timeline: each task is a bar placed on a day, week or month scale, with its progress filled
in, and arrows link a task that must finish to the task that waits for it. People can drag a bar to reschedule it, drag
its ends to change its length and drag the knob under it to set progress. A line marks today, and the task names stay
pinned on the left while the timeline scrolls. It answers "what is planned when, what depends on what, and how far along
are we?".

## When to use

- Tasks with start and end dates and dependencies, edited by dragging: **Gantt**.
- Events at specific times of a day or week (meetings, bookings): **Scheduler**.
- A simple list of dated events with no editing: **Timeline**.
- Work items moved between states (to do, doing, done): **Kanban**.

## How it works

`Gantt` runs once. It keeps its own copy of the tasks: when you pass `tasks` as a signal or getter (`tasks={$tasks}`),
the copy follows it whenever it changes; when the user edits a bar, the copy changes first (the chart shows the result at
once) and then `onChange` tells you.

- **Tasks.** A task is `{ id, name, start, end, progress?, deps?, color?, milestone?, data? }`. `start` and `end` are ISO
  days (`"2026-11-03"`) and `end` is inclusive, so a one-day task has equal start and end. `progress` is 0 to 1. `deps`
  lists the ids of tasks that must finish before this one starts; an arrow runs from the end of each of them to this
  bar's start, and turns red and dashed while they overlap. `color` is a theme colour token. `milestone: true` draws a
  one-day diamond with no length or progress. `data` is anything of yours.
- **Scale.** `scale` is `"day"`, `"week"` (default) or `"month"`; they use 40, 18 and 5 px per day. The header shows
  months, plus days or weeks where they fit. The chart scrolls horizontally and scrolls to today at first.
- **Editing.** With `editable` (default `true`) a drag on a bar moves it, a drag on either end resizes it and a drag on
  the knob sets progress. The same edits work from the keyboard. `onChange(task)` receives the new task after each edit.
- **Cascade.** With `cascade` (default `true`), when an edit would make a successor start before its predecessor ends,
  the successor is pushed later, keeping its length, and so on down the chain. `onChange` is called once for the edited
  task and once for every pushed task, so you save all of them. Set `cascade={false}` to let tasks overlap their
  predecessors (the arrow shows it in red).
- **Other parts.** `arrows` (default `true`) draws the dependency arrows, `todayLine` (default `true`) the today line,
  `names` (default `true`) the pinned names column, `help` the hint under the chart (`true`, `false` or your own
  node), `barLabel(task)` the content of a bar (default the name) and `labels` every built-in text (`today`, `task`,
  `help`, `helpReadonly`, `days(n)`, `done(percent)`, `after(names)`, `moved(name, start, end)`, `pushed(n)`).
- **Size.** `height` is in px (default 420) and `rowHeight` in px (default 36).
- **Motion.** When `tasks` change, bars glide to their new dates and rows, new tasks grow in, removed ones fade out,
  arrows draw themselves and a dropped bar settles with a small pop. `animate={false}` turns it off; reduced motion jumps.

## Props

- `tasks` — array, signal or getter of tasks. **Required.**
- `onChange`, `onSelect` — after an edit (also once per pushed task) / when a bar is clicked or Entered.
- `scale`, `cascade`, `editable`, `arrows`, `todayLine` — behaviour; each accepts a signal.
- `height`, `rowHeight`, `names`, `help`, `barLabel`, `labels` — size and content.
- `animate` — `true` (default, a spring), `false`, an easing name or `{ duration, easing, stagger, delay, enter, update,
  exit }`.
- `label` — accessible name (default "Project timeline"). `class` — extra classes.

## Example

```tsx
import { Gantt, type GanttTask } from "march/components/data/gantt";

function Plan(props: { initial: GanttTask[]; save: (task: GanttTask) => Promise<void> }) {
  let $tasks: GanttTask[] = props.initial;
  let $scale: "day" | "week" | "month" = "week";
  return <section>
    <select bind:value={$scale}>
      <option value="day">Day</option><option value="week">Week</option><option value="month">Month</option>
    </select>
    {/* onChange runs for the edited task and for each task pushed by cascade: keep $tasks in sync and save */}
    <Gantt tasks={$tasks} scale={$scale} height={360}
      onChange={(task) => {
        $tasks = $tasks.map((t) => (t.id === task.id ? task : t));
        void props.save(task);
      }}
      barLabel={(task) => <>{task.name} · {Math.round((task.progress ?? 0) * 100)}%</>} />
  </section>;
}
```

## Accessibility and keyboard

Every bar is a button named with the task, its dates, progress and predecessors. One bar is in the tab order; ↑ and ↓
move between tasks, Enter selects, Alt+← and Alt+→ move the task by a day, and Alt+Shift+← and → change its end (mirrored
in right-to-left languages). Every change is announced in a live region. Hovering or focusing a bar highlights its row and
its arrows. With `editable={false}` the hint says only that ↑ ↓ choose a task.

## Common mistakes

- Treating `end` as exclusive: `end` is the last day, inclusive.
- Not saving the pushed tasks: with `cascade`, a single drag can change many tasks; handle every `onChange` call.
- Passing a copy once (`tasks={props.initial}`) and then changing your own array: pass a signal (`tasks={$tasks}`) so the
  chart follows. Replace the array, do not mutate it.
- Dependencies on ids that do not exist: such a `deps` entry is ignored; check the ids.
- Wrong date text: `"3/11/2026"` is not an ISO day; use `"2026-11-03"`.
