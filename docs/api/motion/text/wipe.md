`wipe(el, options?)` reveals each line of text with a clean mask that slides along the reading direction, like a curtain
being pulled away. It is a sharp, editorial entrance for headlines.

## When to use

- A headline or subtitle that should be uncovered line by line: **wipe**.
- Words rising out of an invisible mask: `maskReveal`. Characters sliding in: `slideIn`.
- Text that must stay perfectly crisp the whole time: `wipe` never blurs or moves the text, it only clips it.

## How it works

The text is split into **lines**, found by measuring where the words wrap. Each line animates `clip-path` from
`inset(0% 100% 0% 0%)` (nothing visible) to `inset(0% 0% 0% 0%)` (everything visible); in right-to-left text the
clip starts from the opposite edge (`inset(0% 0% 0% 100%)`), so the reveal always follows the reading direction.

- Defaults: `duration` 900 ms, `easing` `"in-out"`, `stagger` 160 ms between lines.
- `clip-path` is not on the compositor, but it is cheap for a few lines of text.
- Other options: `delay`, `from` (`"end"` wipes the last line first), `iterations`, `essential`, `keep`.
- An entrance restores the plain text at the end. `out: true` plays it as an exit: the clip closes from the end to the
  start and the lines stay hidden until `stop()`.
- The real text is kept for screen readers in a hidden copy; the clipped parts are `aria-hidden`.
- With reduced motion the text is shown fully at once.

## Returns

A `TextAnimation` (`playback`, `split`, `finished`, `replay()`, `stop()`).

## Example

```tsx
import { wipe } from "march/motion/text";

function Banner() {
  let title!: HTMLElement;

  const hideThenShow = async () => {
    // Close the text first, then reveal it again
    await wipe(title, { out: true, duration: 500 }).finished;
    wipe(title, { stagger: 120 });
  };

  return (
    <header>
      <h1 bind:this={title}>Everything you need to launch</h1>
      <button on:click={hideThenShow}>Replay</button>
    </header>
  );
}
```

## Common mistakes

- Using `by: "char"`: each character is wiped separately, which looks like flickering; keep the default `"line"`.
- Playing an exit and forgetting to call `stop()` afterwards: the lines stay hidden.
- Expecting the lines to be recalculated when the window is resized mid-animation: lines are measured once at start.
