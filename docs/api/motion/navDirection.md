`navDirection(pop?)` answers one question for the navigation that is happening right now: is the user going `"forward"`
(to a new page) or `"back"` (to an earlier entry in the history)? Page transitions use the answer to play the animation
forwards or in reverse. It is exported for tests and for custom navigation wrappers that want the same answer the
built-in transitions use; most apps never call it.

## When to use

- Your own animation around navigation should mirror the direction (a custom slide that goes left on back):
  **navDirection**.
- Animating route changes in general: **pageTransitions**, which already asks it for you.
- Knowing where the user came from (an analytics path, a "back" button label): the router's own state, not this.

## How it works

The browser does not tell a page whether a navigation was forward or back, so March keeps count. The first time a
history entry is seen it is stamped with its order, `history.state.mIdx` (a new entry gets one more than the last). A
history move (`popstate`) to an entry with a lower order is "back"; everything else is "forward". The result is
remembered per entry, so two callers asking about the same navigation (the page and a named outlet that swap together)
get the same answer.

`pop` says whether this navigation came from the browser's history (the back / forward buttons or `history.go`).
A link click or a `navigate()` call is not a pop, so it is always `"forward"`. It defaults to `true`, which is what you
want when you ask during a `popstate` or outlet swap.

Calling it has a small side effect: an entry that has no order yet is stamped with one through `history.replaceState`, so
`history.state` gains an `mIdx` field. `pageTransitions()` initialises the counter when it is installed, so the answer
is only meaningful once that has been done.

## Parameters

- `pop` - `true` (default) if the navigation came from a history move, `false` if the app triggered it.

## Returns

`"forward"` or `"back"`.

## Example

```ts
import { navDirection } from "march/motion";

// A custom navigation wrapper: slide the old page out to the side that matches the direction.
function animatePageOut(page: HTMLElement, fromHistory: boolean) {
  const dir = navDirection(fromHistory);
  const x = dir === "back" ? "100%" : "-100%";
  return page.animate([{ transform: "none" }, { transform: `translateX(${x})` }], { duration: 250 }).finished;
}
```

## Common mistakes

- Calling it a second time for a different purpose in the same navigation and expecting a fresh answer: the answer is
  cached per history entry on purpose.
- Passing `pop = true` for a navigation the app started: a new entry is stamped one past the last, so it still answers
  `"forward"`, but `false` states the intent and skips the comparison.
- Using it before `pageTransitions()` ran: the counter is not initialised yet, so the answer means little.
