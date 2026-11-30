`Scheduler` is a calendar of events with month, week and day views. People drag an event to move it (in the week and day
views the time snaps to `step` minutes; dragging across columns changes the day), drag its edge to change its length, and
drag across an empty slot to create a new one. Everything about dates follows the locale: month and weekday names, the
first day of the week, the 12 or 24 hour clock and the reading direction. Events that overlap in time share the width of
the column; all-day and multi-day events sit in their own lane as bars.

## When to use

- Appointments, meetings and bookings at specific times that people reschedule by dragging: **Scheduler**.
- Work items with start and end dates, dependencies and progress: **Gantt**.
- A plain list of dated happenings with no dragging: **Timeline**.
- Picking a single date or range in a form: the date input or **Calendar**.

## How it works

`Scheduler` runs once and keeps its own copy of the events. When you pass `events` as a signal or getter
(`events={$events}`), the copy follows it; when the user drags or resizes an event, the copy changes first (so the
calendar shows the result immediately) and then `onChange` tells you what to save. The same goes for `view` and `date`:
pass a signal to drive them from outside, and use `onView` and `onDate` to hear about the user's changes.

- **Events.** `{ id, title, start, end, allDay?, color?, location?, data? }`. For timed events `start` and `end` are local
  times as `"YYYY-MM-DDTHH:mm"` and `end` is exclusive. For all-day events (`allDay: true`) both are dates
  (`"YYYY-MM-DD"`) and `end` is the last day, inclusive. `color` is a theme colour token and `data` is anything of yours.
- **Views.** `view` is `"month"`, `"week"` (default) or `"day"`. `date` is the day in view (default today). The toolbar
  has previous / today / next buttons, a title and a view switch; `views` limits the choices (`false` or one view hides
  the switch), `todayButton={false}` removes "Today" and `toolbar={false}` removes the whole bar so you can build your
  own navigation from `view` and `date`. In the month view at most three lanes of bars are drawn per week, and the rest of
  a day collapses into a "+N more" button that opens the day view.
- **Time grid.** `hourHeight` (default 48 px) sets the vertical scale, `height` (default 600 px) the scroll height and
  `startHour` (default 8) the hour scrolled into view first; when today is in view, the grid scrolls to the current time
  instead. `nowLine` (default `true`) draws a line at the current time, `weekends={false}` hides Saturday and Sunday in
  the week view.
- **Editing.** With `editable` (default `true`) events can be moved and resized. `step` (default 15) is the snap in
  minutes. `onChange(event, { start, end, allDay })` is called after each change. Creating needs `onCreate(range)`: in the
  week and day views a drag over an empty slot makes a draft block and calls it with the dragged range, and a simple
  click calls it with a one hour range; in the month view a double click on a day calls it with an all-day range. The
  calendar does not add the event itself: add it to your list in `onCreate`.
- **Content and texts.** `renderEvent(event, { view, time })` replaces the content of an event (default: title, time and
  place). `labels` replaces every built-in text (`allDay`, `more(n)`, `month`, `week`, `day`, `period`, `previous`,
  `today`, `next`, `view`, `help`, `moved(title, day, time)`). `locale` overrides the app locale for dates only. `help`
  is the hint under the calendar (`true`, `false` or your own node).
- **Motion.** Changing the period slides the grid in the direction of travel, a dropped event settles with a spring.
  `animate={false}` turns this off; reduced motion also jumps.

## Props

- `events` — array, signal or getter of events. **Required.**
- `view`, `onView`, `date`, `onDate` — what is shown and how changes are reported.
- `onChange`, `onCreate`, `onSelect` — edits, creation and click / Enter on an event.
- `step`, `hourHeight`, `startHour`, `weekends`, `height`, `nowLine` — time grid.
- `editable`, `locale`, `toolbar`, `views`, `todayButton`, `help` — behaviour and chrome.
- `renderEvent`, `labels`, `animate`, `label` (accessible name, default "Calendar"), `class`.

## Example

```tsx
import { Scheduler, type SchedulerEvent } from "march/components/data/scheduler";

function Agenda(props: { initial: SchedulerEvent[]; save: (e: SchedulerEvent) => Promise<void> }) {
  let $events: SchedulerEvent[] = props.initial;
  let $view: "month" | "week" | "day" = "week";
  return <Scheduler events={$events} view={$view} onView={(v) => { $view = v; }} step={15}
    // the calendar already shows the moved event; save it and keep your list in sync
    onChange={(event, range) => {
      const next = { ...event, ...range };
      $events = $events.map((e) => (e.id === event.id ? next : e));
      void props.save(next);
    }}
    // creating is up to you: add an event for the range the user dragged
    onCreate={(range) => {
      $events = [...$events, { id: crypto.randomUUID(), title: "New event", ...range }];
    }}
    renderEvent={(event, { time }) => <><b>{event.title}</b> <small>{time}</small></>} />;
}
```

## Accessibility and keyboard

Month and time grids are `role="grid"` with column headers. In the month view the days are one roving tab stop: arrow
keys move between days and Enter opens the day. Every event is a button whose name says its title, day, time and place.
Keyboard edits: Alt+arrows move an event (↑ ↓ by `step` in the time grid, ← → by a day, mirrored in right-to-left
languages), Alt+Shift+↑ ↓ changes its length, and PageUp and PageDown change the period. Each change is announced in a
live region. Motion follows the motion engine, so reduced motion applies.

## Common mistakes

- Expecting `onCreate` to add the event: it only reports the range; push a new event into your own list.
- Using local-time text with a time zone (`"2026-03-03T10:00:00Z"`): use local `"YYYY-MM-DDTHH:mm"` strings.
- Treating the end of an all-day event as exclusive: it is the last day, inclusive.
- Mutating your events array (`$events.push(e)`): replace it (`$events = [...$events, e]`) so the signal notices.
- Making `height` too small for the week view: the time grid scrolls inside `height`; give it room (or use the day view).
