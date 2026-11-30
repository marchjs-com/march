`scrollProgress` gives you scroll progress as a reactive value between 0 and 1. With no argument it is how far the
whole page has been scrolled; with an element it is how far that element has travelled through the viewport. Because
it is a function that reads a signal, you can use it directly in JSX, in computed values and in effects, and the page
updates as the person scrolls.

## When to use

- A progress label, a ring or a "back to top" button that appears after some scrolling, driven by a number:
  **scrollProgress**.
- A progress bar that simply scales with the scroll: `scrollIndicator` does the whole job.
- An animation that follows the scroll: `scrollTimeline`.
- One-time reading of the number: `scrollFraction`.

## How it works

You call it inside a component (or any reactive owner). It creates a signal, listens to the window's `scroll` and
`resize` events (passive), and re-measures at most once per frame. It measures once straight away, so the first value
is right. The listeners are removed with the current owner's cleanup, so there is nothing to dispose by hand.

- No target: `scrollY / (scrollHeight - innerHeight)`, clamped to 0..1. A page that does not scroll gives 0.
- Target element (or a function returning one, for an element that appears later): 0 when the element's top edge
  reaches the bottom of the viewport, 1 when its bottom edge leaves the top. Only window scrolling is followed; for a
  scrolling panel use `scrollFraction` / `scrollIndicator` with `source`.

## Parameters

- `target` — optional: an `Element`, or `() => Element | null`. Omit it for the whole page.

## Returns

A function `() => number` (0..1). Call it to read the value; reads inside reactive code subscribe.

## Example

```tsx
import { scrollProgress } from "march/motion";

function ArticleHeader(props: { title: string }) {
  // 0..1 for the whole page
  const progress = scrollProgress();
  const percent = () => Math.round(progress() * 100);
  return (
    <header class="article-head">
      <h1>{props.title}</h1>
      <span class="read">{percent()}% read</span>
      {/* the button shows only after 30 % of the page */}
      <If when={progress() > 0.3}><button on:click={() => window.scrollTo({ top: 0 })}>Top</button></If>
    </header>
  );
}
```

## Common mistakes

- Calling it outside a component or effect: nothing removes the listeners; keep it where an owner exists.
- Passing an element that is not in the document yet: the first value is 0 until it is measured again (the next scroll
  or resize); pass `() => el` so it is looked up on every measure.
- Expecting panel scrolling: only the window is observed.
