`ScrollToTop` is the round "back to top" button that appears in the corner once the reader has scrolled down a long
page, and scrolls back to the top when pressed. You add it once; it watches the scrolling by itself, shows and hides
with a short animation, scrolls smoothly (or jumps when the user prefers reduced motion), and places itself in the
bottom-end corner of the page next to the other corner controls so they never overlap.

## When to use

- Long pages people read from top to bottom (articles, documentation, feeds): **ScrollToTop**, once per app.
- Inside a `Layout`: you usually do not need it at all, because the Layout's `scrollToTop` feature (on by default) adds
  it for you.
- A long box that scrolls inside the page (a log panel, a chat): `ScrollToTop` with `inline` and `target={box}`,
  rendered inside that box's frame.
- A "jump to section" link: a normal anchor link or the router; ScrollToTop only goes to the top.

## How it works

`ScrollToTop` draws an `IconButton` (`variant="raised"`, `shape="round"`, `size="lg"`, up-arrow icon, named "Back to
top"). Unless `inline` is set, it does not stay where you wrote it: it adds the button to the page's bottom-end corner
(`BottomRightControls`, ordered by `order`) and leaves an empty comment in its place.

- **What it watches.** One `scroll` listener on the document (capture phase, passive) sees every scroll. Without
  `target` it reacts only to the page: the window, or an element that is the page's main scrolling area (`<main>`,
  an app shell's `.m-shell-main`, or anything with `data-m-scroll-root`), and it remembers which of them scrolled
  last. A box that scrolls inside the page (a demo, a list, a code block) is ignored. With `target`, it follows only
  that element (or the window). The listener is removed when the component's owner is disposed.
- **When it shows.** Once the scrolled distance is greater than `threshold` (default 320px), or when the reader reaches
  the end of something that cannot scroll that far (a short article). `threshold={0}` keeps it always visible.
- **Hidden state.** While hidden, the button is `inert` (out of the Tab order and the accessibility tree) and has
  `data-shown="false"`. Appearing and leaving play the `motion` preset.
- **Pressing it** scrolls the remembered scroller to the top with the browser's own smooth scrolling, which keeps its
  aim while content above changes height and stops when the user scrolls. With `smooth={false}` or reduced motion it
  jumps at once.

## Props

- `threshold` — scrolled pixels after which the button appears. Default `320`; `0` means always shown.
- `order` — position among the corner controls; lower is nearer the edge. Default `0`.
- `inline` — `true` renders the button where you wrote it instead of in the corner.
- `target` — the element (or `window`) to watch and scroll. Default: the page (the window, or the main scrolling area).
- `label` — accessible name and tooltip (string or accessor). Default "Back to top" (translated).
- `icon` — your own icon or node. Default: an up arrow.
- `motion` — how it appears and leaves: `"pop"` (default: grows and rises 12px), `"fade"`, `"slide"`, `"none"` /
  `false` (shown and hidden at once by CSS), or `(el, shown) => …` to run your own animation.
- `smooth` — `false` jumps to the top instead of scrolling. Default `true`.
- `class` — extra classes on the button (`.m-to-top`). `m:color` tints the icon and the hover border.

## Example

```tsx
import { If } from "march";
import { ScrollToTop } from "march/ui";
import { chevronUp } from "march/icons";

function ArticlePage(props: { title: string; body: unknown }) {
  return <article>
    <h1>{props.title}</h1>
    {props.body}
    {/* once per page: appears after 600 px, sits nearest the corner edge */}
    <ScrollToTop threshold={600} order={-1} icon={chevronUp} motion="fade" label="Back to the title" />
  </article>;
}

// a scrolling log box with its own button inside the frame
function LogPanel(props: { lines: string[] }) {
  let $box: HTMLElement | null = null;
  return <div class="log-frame">
    <pre class="log" ref={(el: HTMLElement) => { $box = el; }}>{props.lines.join("\n")}</pre>
    {/* drawn once the box exists, so `target` is the element */}
    <If when={$box}>{(box: HTMLElement) => <ScrollToTop inline target={box} threshold={200} />}</If>
  </div>;
}
```

## Accessibility and keyboard

It is a named `IconButton`: Tab reaches it only while it is shown (it is `inert` while hidden), Enter and Space press
it. After scrolling, focus stays on the button; the page content is not focused. With reduced motion the scroll back
is instant.

## Common mistakes

- Adding it inside a `Layout` that already has the `scrollToTop` feature: two buttons appear in the corner.
- Rendering it in every page component of a single-page app: the corner button is not taken out of the corner when its
  component is removed, so each mount adds another. Add it once at the app's root.
- Passing `target` for a box without `inline`: the button still goes to the page corner, far from the box.
