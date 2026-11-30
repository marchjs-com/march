`OverflowText` keeps a text on one line and, only when it is too long for its box, lets it scroll so the hidden part
can be read: a long file name in a tab, a song title in a player, a menu item that is cut. Text that fits stays still
and costs nothing. While it is cut, the hidden edge fades out (or shows an ellipsis), so the reader sees that more text
follows. It is the single-line counterpart of **ClampText**, and **Marquee** is the same component preset as an
always-running ticker.

## When to use

- A one-line label that may be longer than its place (tabs, list rows, sidebar items, cards): **OverflowText**.
- A news ticker or an endless strip of logos that moves whenever it is on screen: **Marquee**.
- A paragraph that should fold to a few lines with "more": **ClampText**.
- A label that can simply wrap to a second line: plain text; do not add motion that is not needed.

## How it works

`OverflowText` returns `span.m-marquee` (with `dir="auto"`) holding a track and the item with your text. Everything else
happens after it is in the document.

- Measuring: a ResizeObserver on the box and the text reports their sizes; the overflow distance is
  `item.scrollWidth - box.clientWidth`. Above one pixel the root gets `is-overflow` (the fade or ellipsis shows). Many
  instances measure in one batch (all reads, then all writes), so a dock of 50 tabs lays the page out once.
- Triggers decide when it may move: `hover` and `focus` (the default) listen on a host element, by default the nearest
  `a`, `button`, `li`, `label`, `summary`, `[tabindex]`, `[role=option]`, `[role=menuitem]` or `[role=tab]` around
  it, so hovering the whole row starts the title. `always` moves all the time; `visible` moves while it is on screen
  (IntersectionObserver). `play` is an extra condition (keep the selected item scrolling).
- It moves only if it overflows, is triggered, is not `disabled` and the person has not asked for reduced motion.
  After `delay` ms the scrolling code is loaded (its own small chunk, fetched as soon as some text overflows) and the
  track is animated with the Web Animations API on `transform` only, through the motion engine, so global speed and
  "stop all" apply. When the trigger ends, the animation is cancelled and the text snaps back.
- Modes: `bounce` travels to the end, waits `pause` ms, travels back, waits, and repeats. `once` does that one time.
  `loop` appends a separator and an `aria-hidden` copy and scrolls endlessly and linearly, like a ticker.
- Right-to-left text scrolls the other way, and the fade sits on the logical edges.
- Under reduced motion it never moves: the end fades (or shows an ellipsis) and the full text becomes the element's
  `title` tooltip.
- `duplicate` repeats the content inside the item (`.m-marquee-unit` plus inert, `aria-hidden` copies) so a short strip
  is wider than its box and loops without gaps.
- Observers, listeners, timers and the animation are cleaned up when the owner (the `<If>` branch, the `<For>` row) is
  disposed.

## Props

- `text` — the text (string or accessor). Without it, `children` are used (any nodes).
- `trigger` — `"hover"`, `"focus"`, `"always"`, `"visible"` or a list of them. Default `["hover", "focus"]`.
- `mode` — `"bounce"` (default), `"loop"` or `"once"`.
- `speed` — pixels per second, default `40` (minimum 5).
- `pause` — hold at each end in ms, default `1000`.
- `delay` — wait after the trigger before moving, ms, default `250`.
- `easing` — CSS easing of each travel in `bounce` / `once`, default `"ease-in-out"`. The loop is always linear.
- `separator` — between loop copies: text or node, default `"•"`; `false` puts nothing between them.
- `duplicate` — an endless strip: `true` adds as many copies as fill the width (at least one, at most 24); a number
  adds exactly that many.
- `disabled` — `true` (or an accessor) never scrolls; the text stays clipped with its fade or ellipsis.
- `fade` — fade the clipped edge (default `true`); `false` shows an ellipsis instead.
- `play` — accessor; while true the text keeps moving regardless of hover or focus.
- `host` — the element (or a function returning it) whose hover / focus starts it.
- `class` — extra classes. Any other attribute (`id`, `aria-*`, `data-*`) goes to the root span.

## Example

```tsx
import { OverflowText } from "march/ui";
import { For } from "march";

function FileTabs(props: { files: { id: string; name: string }[]; active: () => string; open: (id: string) => void }) {
  return <div role="tablist" class="tabs">
    <For each={props.files} key="id">{(f) =>
      <button role="tab" aria-selected={props.active() === f().id} on:click={() => props.open(f().id)}>
        {/* scrolls when the tab is hovered or focused; the active tab keeps scrolling */}
        <OverflowText text={f().name} play={() => props.active() === f().id} />
      </button>
    }</For>
  </div>;
}

function NowPlaying(props: { title: () => string; motion: () => boolean }) {
  // a long title travels to the end and back once each time it comes into view; never when motion is off
  return <OverflowText text={props.title} trigger="visible" mode="once" disabled={() => !props.motion()} />;
}
```

## Accessibility and keyboard

Screen readers read the text once: loop and `duplicate` copies are `aria-hidden` and `inert`, so links inside them are
neither read nor focused. The `focus` trigger means keyboard users get the same scrolling as mouse users when they Tab
to the row. `prefers-reduced-motion` stops all movement and puts the full text in a tooltip. `dir="auto"` keeps mixed
scripts in the right order.

## Common mistakes

- Putting it in a box without a width limit: in a growing flex child the box simply widens and nothing overflows. Give
  the parent `min-width: 0` or a fixed width.
- Expecting the text to scroll when it fits: it never moves then, by design. For a strip that must always move, use
  `Marquee` with `duplicate`.
- Writing your own `@keyframes` marquee: it ignores reduced motion, RTL and the motion engine's global stop.
- Changing `mode`, `trigger` or `duplicate` later: they are read once when the component is created (`speed`,
  `pause`, `easing` and `separator` are plain values read again at each start, not live).
