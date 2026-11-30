`HorizontalScroll` turns vertical scrolling into sideways movement. The section pins to the screen while the visitor
scrolls down the page, and its panels slide from right to left, so the last panel arrives exactly as the section ends.
It is a way to show a row of case studies, steps or features as a journey rather than a list, using the scroll wheel the
visitor already uses.

## When to use

- A short series of panels (3 to 7) that should be seen in order, such as steps or case studies: **HorizontalScroll**.
- A strip people browse freely with the finger, with no pinning: `HorizontalScroll` with `pinned={false}`, or a plain
  scroll-snap container.
- A story whose picture changes while text scrolls: `ScrollStory`.
- An endless ticker of logos: `LogoCloud variant="marquee"`.

## How it works

The component is a `<section class="m-hs">` containing a pinned stage, a track with your panels and, by default, a progress
line. It measures the track: the extra width that does not fit (`overflow`) becomes extra height of the section, so
scrolling down by that many pixels moves the track sideways by the same amount. The motion core reports the passage of the
section (from its top reaching the top of the viewport until its end reaches the bottom), and the track is moved with a
`translate3d` transform, so nothing re-lays out while scrolling. A `ResizeObserver` re-measures when the panels or the
screen change size.

- **Direction.** In right-to-left text the track moves the other way.
- **Native mode.** On touch screens (`(hover: none)`), with reduced motion, or with `pinned={false}`, there is no pinning:
  the section becomes an ordinary horizontal scroller with snap points. The class `is-native` marks this state and the
  decision is re-evaluated live.
- **Panels.** Each child is a panel; a string or number child is drawn as a plain text card (useful for data-driven
  titles). Panel width is `panel` (any CSS length; default `min(80vw, 32rem)`).
- **Progress.** A line under the panels follows the pinned passage (`progress={false}` hides it).
- `label` gives the section the accessible name and the `region` role; without it the section has no role.

## Props

- `children` — the panels.
- `panel` — panel width (CSS length).
- `label` — accessible name of the region.
- `progress` — the progress line (default true).
- `pinned` — pin and move with the page scroll (default true); `false`: always a native scroller.
- `class` — extra class on the section (`.m-hs`).

## Example

```tsx
import { HorizontalScroll } from "march/landing";
import { Card } from "march/ui";

function Cases() {
  const cases = [
    { name: "Atlas Bank", result: "Load time down 60 %" },
    { name: "Nova Health", result: "Booking conversion up 22 %" },
    { name: "Kite Mobility", result: "One codebase for web and app" },
  ];
  return <HorizontalScroll label="Case studies" panel="min(80vw, 28rem)">
    {cases.map((c) => <Card>
      <h3>{c.name}</h3>
      <p>{c.result}</p>
    </Card>)}
  </HorizontalScroll>;
}
```

## Accessibility and keyboard

Native mode is a normal scrollable area; the pinned mode is driven by the page scroll, so keyboard scrolling (Space, Page
Down, arrows) works as usual. All panels stay in the DOM, so screen readers read them in order. Give the section a `label`
so it is announced as a region.

## Common mistakes

- Putting very tall panels in: the stage is one screen tall; panels taller than the viewport are cut off.
- Using only one or two panels: there is nothing to pin for; use a plain row.
- Placing it inside an element with `overflow: hidden` or its own scroll: the pinning depends on page scrolling.
- Expecting the same experience on a phone: touch screens always get the native scroller with snap points.
