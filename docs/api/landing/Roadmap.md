`Roadmap` is a vertical timeline for a product roadmap, a company story or a work history. Each entry has a time
("2025 Q1"), a title, a body and a status: **done**, **now** or **next**. A line runs down beside the entries and fills as
the visitor scrolls; the dot of every entry the fill has passed lights up, and the current ("now") one pulses. A small
status badge sits next to each title.

## When to use

- "Where we are and where we are going": **Roadmap**.
- A static list of dated events with no scroll effect: the **Timeline** component from `march/ui` (Roadmap is a Timeline
  with a scroll-driven line), or `<Roadmap scroll={false}>` for the same look without the fill.
- Steps of a process the visitor goes through, with media: **ScrollStory**.

## How it works

The component runs once. It maps `items` to Timeline entries, draws a vertical Progress line behind them and wires two
scroll listeners to the section.

- **Status.** `done` colours the dot as success, `now` as info and pulses, `next` (also the default when `status` is
  missing) is neutral. The class `is-done` / `is-now` / `is-next` goes on the entry; the badge text comes from `labels`.
- **Line fill.** The fill is the motion core's `scrollIndicator` (scaleY). It is a progress indicator, so it keeps
  working with reduced motion. The fill runs while the section crosses the viewport from 20 % to 75 %.
- **Dots.** On every scroll frame each entry's top is compared to the fill's edge; entries the fill passed get
  `is-passed`, which lights the dot.
- **Entrance.** Entries slide in from the start one after another (Reveal, `start` effect); `reveal={false}` removes it.
- With `scroll={false}` the line is full and every dot is as styled by its status; `rail={false}` removes the line.

## Props

- `items` — array of `{ time?, title, body?, status?, icon? }`. `status` is `"done"`, `"now"` or `"next"`; an entry
  with no status has no badge. `icon` replaces the dot's content.
- `badges` — `true` (default) the status badge next to the title; `false` none; or `(status, text) => node`.
- `scroll` — `false` stops the fill from following the scroll (default `true`).
- `rail` — `false` hides the line (default `true`).
- `labels` — texts of the statuses, `{ done?, now?, next? }`; defaults "Done", "In progress", "Planned" (translated).
- `reveal` — Reveal options or `false`.
- `class` — extra class on the root `.m-rm`.

## Example

```tsx
import { Roadmap, SiteSection } from "march/landing";

function Plan() {
  return <SiteSection id="roadmap" eyebrow="Roadmap" title="What we ship, and when">
    <Roadmap
      items={[
        { time: "2025 Q1", title: "Public launch", body: "Editor, hosting and the first templates.", status: "done" },
        { time: "2025 Q3", title: "Teams", body: "Shared projects, roles and comments.", status: "now" },
        { time: "2026", title: "Marketplace", body: "Sell your own components.", status: "next" },
      ]}
      labels={{ now: "Building now" }}
    />
  </SiteSection>;
}
```

## Accessibility and keyboard

The entries are a list; the status is written as badge text, so it does not rely on colour only. The line is
decorative (`aria-hidden`). Nothing in it is interactive. With reduced motion the entries are shown at once and the
fill follows the scroll without easing.

## Common mistakes

- Leaving `status` out and expecting a badge: no status, no badge (the dot is neutral).
- Putting many entries in a short container: the fill range is 20 %–75 % of the section, so a very tall section fills
  slowly; keep entries concise.
- Using it as an interactive stepper: it has no selection or click behaviour.
