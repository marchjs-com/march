`scroll()` returns the scroll manager's instance: everything about the page's scrolling in one place. The current
position, direction and progress as reactive values; a scroll lock for dialogs and drawers that does not make the page
jump; saved scroll positions to restore later; `to()` to scroll to an element below a fixed header; and scrollspy to know
which section is being read.

## When to use

- A reading-progress bar, a "back to top" button that appears after scrolling, a header that hides on scroll down:
  `y()`, `progress()`, `direction()`.
- A modal, drawer or menu that must stop the page behind it from scrolling: `lock()`.
- Returning to where the user was in a list or after navigating back: `save()` / `restore()`.
- A table of contents that highlights the current heading: `spy()`.
- Component-level scrolling inside an element: the element's own scroll events; this manager is about the page.

## How it works

`x()`, `y()`, `direction()` (`"up"`, `"down"` or `"none"`) and `progress()` (0 to 1 down the page) are signals. The
scroll and resize listeners are added the first time you read one of them, and updates are throttled to one per animation
frame.

`lock()` returns a `release` function. Locks are counted: the page stays locked until every `release` has been called,
so two dialogs open at once work. The first lock sets `overflow: hidden` on the root element and adds
`padding-inline-end` equal to the scrollbar width, so the layout does not shift. `locked()` is reactive.

`save(key?)` stores the current scroll position (default key: path + query). It keeps the newest `keep` (50) entries in
`sessionStorage` under `storageKey` (default `"m.scroll"`; `null` = memory only). `restore(key?)` scrolls back and returns
whether something was found.

`to(target, { smooth, offset })` scrolls to an element (id, `"#id"` or node) or a y number, leaving `offset` pixels (default
`config.offset`, 64) for a fixed header. `smooth` is ignored when the user prefers reduced motion.

`spy(targets, { offset, root })` returns `{ active, stop }`: `active()` is the id of the last section whose top has passed
the reading line (`offset` below the top of the page or of `root`), and the last section wins when you reach the bottom.
It is removed with the owner or by `stop()`.

Events: `scroll:lock` (`{ count }`), `scroll:unlock`, `scroll:restore` (`{ key, y }`), `scroll:spy` (`{ id }`).

## Example

```tsx
import { scroll } from "march/managers";

export function Docs() {
  const s = scroll();
  const spy = s.spy(["#intro", "#api", "#faq"]);
  return (
    <>
      <nav>
        <a href="#intro" aria-current={spy.active() === "intro" ? "true" : undefined}>Intro</a>
        <a href="#api" aria-current={spy.active() === "api" ? "true" : undefined}>API</a>
      </nav>
      <div style={{ width: `${s.progress() * 100}%`, height: "3px", background: "currentColor" }} />
      <button hidden={s.y() < 400} on:click={() => s.to(0, { smooth: true })}>Back to top</button>
    </>
  );
}
```

## Common mistakes

- Locking and forgetting to call `release` when the dialog closes: the page stays frozen. Call it in `onCleanup`.
- Setting `overflow: hidden` on `body` yourself while the manager also locks the root element.
- Expecting `spy` to find ids that do not exist yet: only elements with an `id` in the page are considered.
