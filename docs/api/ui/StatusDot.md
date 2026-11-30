`StatusDot` is a small coloured dot that shows a state at a glance: green for online or live, amber for unsaved or
away, red for failed or offline, grey for idle. It can breathe (a ring pulsing around it) or blink to draw the eye to
something that is happening now. With a `label` it is an image that screen readers name ("Online"); without one it is
pure decoration next to text that already says the state. The same dot, drawn hollow, is the point of a timeline entry
or a kanban marker.

## When to use

- A state next to a name, a row or a tab (online, live, building, changed): **StatusDot**.
- A state that needs words on screen ("Draft", "Paid"): **Badge**, possibly with a StatusDot inside or next to it.
- A yes / no / partly answer in a table: **CheckMark**.
- Something is loading: **Spinner**; a dot that blinks forever is not a loading indicator.
- A count on an icon (3 unread): **Badge** with a number.

## How it works

`StatusDot` runs once and returns a `<span class="m-status-dot">` that is an inline-block circle (0.5rem by default),
aligned with the middle of the text. Every prop may be a signal or an accessor, and the classes and ARIA attributes
follow it.

- `tone` sets the colour through the CSS variable `--m-status-dot-c`: `success` (default) green, `danger` red, `warn`
  amber, `info` the theme's info colour, `primary` the theme's primary (or the `m:color` accent), `neutral` the muted
  grey.
- `m:color="brand-orange"` (a common prop) replaces the tone colour with a theme colour token.
- `pulse`: `true` or `"ring"` draws a ring around the dot that fades in and out; `"blink"` fades the dot itself. Both
  stop when the person prefers reduced motion.
- `hollow` draws a 2px ring in the colour on the surface colour instead of a filled dot, with room for children (a
  small icon) in the middle.
- `label`: with text the dot gets `role="img"` and `aria-label`; without it (or with an empty string) it gets
  `aria-hidden="true"`.
- Other attributes (`title`, `id`, `data-*`) are passed to the span.

## Props

- `tone` — `"neutral"`, `"primary"`, `"info"`, `"success"` (default), `"warn"` or `"danger"`.
- `pulse` — `false` (default, still), `true` / `"ring"` (a breathing ring), `"blink"` (the dot fades in and out).
- `size` — `"xs"` (6px), `"sm"` (7px), `"md"` (8px, default) or `"lg"` (about 10px).
- `label` — the accessible name ("Online", "Build failed"). Without it the dot is decorative.
- `hollow` — `true` draws a ring instead of a filled dot; `children` (an icon) sit inside. The ring is as small as
  the dot (0.5rem at `md`), so for a mark inside give it a larger box with your own class.
- `children` — with `hollow`, a small mark inside the ring.
- `class` — extra classes on the dot.

## Example

```tsx
import { StatusDot } from "march/ui";

type Member = { id: string; name: string; status: "online" | "away" | "offline" };
const tones = { online: "success", away: "warn", offline: "neutral" } as const;

function TeamList(props: { members: Member[]; deploying: boolean }) {
  return <section>
    <h3>
      {/* the word is visible, so the dot is decoration; it pulses while the deploy runs */}
      <StatusDot tone="info" pulse={props.deploying} /> {props.deploying ? "Deploying" : "Idle"}
    </h3>
    <ul>
      <For each={props.members} key="id">{(m) =>
        <li>
          {/* no visible status word here: the dot carries a label for screen readers */}
          <StatusDot tone={tones[m().status]} label={m().status} size="sm" />
          {m().name}
        </li>}
      </For>
    </ul>
  </section>;
}
```

## Accessibility and keyboard

A labelled dot is `role="img"` with its label, so screen readers say "Online, Ada". An unlabelled dot is `aria-hidden`:
then the state must be in the text next to it, because colour alone does not reach people who cannot see it or who
cannot tell red from green. Choose one of the two for each dot. The dot is not focusable; a `title` attribute gives a
mouse tooltip but is not a replacement for `label`. Pulse and blink stop under reduced motion.

## Common mistakes

- Showing a state only by colour (an unlabelled dot with no text): add a `label` or a visible word.
- Writing `color="brand-orange"`: the `color` attribute is dropped. Use the common prop `m:color="brand-orange"`.
- Pulsing every dot in a list: movement only works when it is rare. Pulse the one thing that is happening now.
- Using `label` and a visible word for the same state: screen readers say it twice. Keep the word and drop the label.
