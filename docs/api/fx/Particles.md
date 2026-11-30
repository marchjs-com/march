`Particles` draws a field of small dots that drift slowly across a canvas, optionally joined by thin lines when two dots
come close, and optionally pulled towards the mouse pointer. It is a decorative background for hero sections and
landing pages, not a data visualisation.

## When to use

- A calm, "network" style animated background behind a title: **Particles**.
- Soft blurred colour blobs instead of dots: `Aurora`.
- A one-time celebration: `confetti`. A light that follows the pointer on a card: `spotlight`.
- Real charts or graphs of data: use the charts engine, not this.

## How it works

`Particles` returns a single `<canvas>` (`class="m-fx-canvas"`, `aria-hidden="true"`, `role="presentation"`, so
assistive technology skips it). It is not reactive: `count`, `speed`, `links`, `color` and `interactive` are read once
when it is created, and the dot positions are kept in plain objects, not signals.

- The canvas takes its size from its box in the layout (a `ResizeObserver` keeps it in sync, with the device pixel ratio
  capped at 2). The dots are created once the canvas has a real size, so building it before it is attached is fine; on
  later resizes the dots are scaled to the new box.
- Every frame (on the motion engine's frame clock) each dot moves by its velocity, loses 0.5% of it (friction) and
  bounces at the edges. Dots closer than `links` pixels are joined by a line that fades with distance.
- With `interactive`, a mouse pointer over the canvas pulls dots within 140 px towards it. The listener is on the window
  because the canvas usually sits behind content; touch and pen input are ignored.
- Drawing stops when the tab is hidden and resumes when it is shown again. With reduced motion a single still frame
  is drawn.
- Cleanup is automatic: the frame loop, the resize observer and the listeners are removed with the owner that created it.

## Props

- `count` (default `70`): number of dots. The more dots, the more line checks; keep it under a few hundred with `links`.
- `speed` (default `0.35`): starting speed; each dot gets a random velocity up to half this value per axis.
- `links` (default `110`): distance in pixels under which two dots are joined by a line. `0` draws no lines.
- `color` (default `"var(--m-primary)"`): any CSS colour, `var()` references included. It is resolved to a real colour
  where the canvas lives (a canvas cannot read `var()`), so it follows the theme and accent in force when the canvas is
  sized.
- `interactive` (default off): enables the pointer attraction described above.
- `class`: extra classes. Use `m-fx-fill` to stretch the canvas over a positioned parent behind its content.

## Example

```tsx
import { Particles } from "march/fx";

function Hero() {
  return (
    <section style={{ position: "relative", minHeight: "60vh", overflow: "hidden" }}>
      {/* Behind the content: absolutely positioned, fills the section */}
      <Particles class="m-fx-fill" count={90} links={120} speed={0.3} color="var(--m-accent, var(--m-primary))" interactive />
      <div style={{ position: "relative", zIndex: 1 }}>
        <h1>Build something that moves</h1>
      </div>
    </section>
  );
}
```

## Common mistakes

- Forgetting a size: without `m-fx-fill` (or your own CSS) the canvas is `display: block; width: 100%; height: 100%`
  of a parent that may have no height, so nothing is visible.
- Changing `count` or `color` through a signal and expecting an update: the props are read once; re-create the
  component (for example by toggling the `<If>` that renders it).
- Letting the canvas cover your content: it must sit behind it (`z-index`); `m-fx-fill` uses `z-index: 0`, so give the
  content a higher `z-index` and `position: relative`.
