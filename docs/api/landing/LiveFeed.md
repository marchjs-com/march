`LiveFeed` is a living wall of activity: new items arrive at the top ("Elif joined the Kadıköy run", "New order from
Berlin"), the oldest ones leave, and the page looks inhabited. It works with real data (a list you update from a socket
or a store) or with a function that pulls one new item every few seconds, which is how a marketing page shows
what usage feels like before there is real traffic to show.

## When to use

- A "what is happening now" strip on a landing or dashboard page, with a handful of recent events: **LiveFeed**.
- A single changing number: `LiveCounter` or `Counter`.
- A full, scrollable history the user can read and act on: a normal `For` list, `Feed` or a table. LiveFeed only keeps
  `max` items.
- Moving logos: `LogoCloud` with `variant="marquee"`.

## How it works

Items are `{ id, title, body?, avatar?, meta?, color? }`. `id` must be unique: an id that is already shown is ignored.

Two ways to feed it:

- **`items`**: a reactive list, newest first. When a new first item appears the feed slides it in. The first run draws
  what is there without animation.
- **`next`**: a function that returns one new item (or nothing). It is called `max` times at the start to fill the feed
  (no animation, so the feed has its final size from the first paint and never grows), then every `every` ms (default
  2400) while the feed is on screen, not paused and not hovered. `first` shortens the wait before the first call.

What the visitor sees:

- Only `max` items (default 5) are kept; the oldest beyond that leaves with the `leave` motion.
- `variant="list"` (default) is rows with the newest on top; `variant="wall"` is a grid of cards.
- A new item arrives with `enter` (default `flip`), a ring of its colour glows around it (`glow`), and the others glide to
  their new places (`move={false}` makes them jump). `enter` / `leave` take a preset name (see `FEED_ENTER` and
  `FEED_LEAVE`), `"none"`, or your own `{ keyframes, duration?, easing? }`. Reduced motion shows changes without movement.
- **Pausing.** Moving content must be stoppable: the feed pauses while the pointer or the keyboard focus is inside
  (`pauseOnHover={false}` turns this off), and a pill button "Live · pause" toggles it (`pausable={false}` hides the button;
  `pauseLabel`, `resumeLabel` change the texts; `pulse={false}` removes the pulsing dot). It never pulls while it is off
  screen.
- Each item is a `ListRow` (an `Avatar` with the `avatar` text, or a status dot if there is none; the `title`, `body` and
  `meta`). `renderItem(item)` replaces the inside of the row or card; the list item, its motion and the glow stay.
- **Announcing.** `live="polite"` makes screen readers announce new items; the default `"off"` keeps a busy feed silent.

## Props

- `items`, `next`, `every`, `first`, `max` — the data and its pace.
- `variant`, `enter`, `leave`, `glow`, `move` — the look and the motion.
- `renderItem` — custom content for an item.
- `pausable`, `pauseOnHover`, `pauseLabel`, `resumeLabel`, `pulse` — pause behaviour.
- `label` (default "Live activity"), `live`, `class`.

## Example

```tsx
import { LiveFeed } from "march/landing";

const names = ["Elif", "Mert", "Ayşe", "Can", "Zeynep"];
const runs = ["Kadıköy evening run", "Bosphorus ride", "Sunday swim"];
let n = 0;

function Activity() {
  return <LiveFeed
    variant="list"
    max={5}
    every={2200}
    first={600}
    enter="drop"
    leave="fade"
    label="Recent activity"
    next={() => {
      n += 1;
      return {
        id: n,
        avatar: names[n % names.length]![0],
        title: `${names[n % names.length]} joined ${runs[n % runs.length]}`,
        meta: "now",
        color: n % 2 ? "brand-blue" : "brand-green",
      };
    }}
  />;
}
```

## Accessibility and keyboard

The feed is a labelled `section`; the pause button is a normal button with `aria-pressed`, so people can stop the motion
(WCAG 2.2.2). Focus inside the feed pauses it. Announcements are off unless you set `live="polite"`; avoid it for a fast
feed. Entrance motion is skipped for reduced motion.

## Common mistakes

- Reusing ids: `next` returning the same `id` twice adds nothing the second time. Use a counter or the event id.
- Giving both `items` and `next`: both run and both add items. Use one.
- Mutating the `items` array in place: replace it with a new array (`$events = [e, ...$events]`).
- Using it as the only place users can read important events: it keeps `max` items and moves on.
