`navigating()` is a reactive boolean that is `true` while the router is busy moving to a new page: loading its lazy
chunk, running guards, waiting for a layout. Use it to show your own loading indicator.

## When to use

- A global busy indicator, a dimmed content area, a disabled "New" button while a page loads: **navigating()**.
- The thin progress bar and the clicked link's spinner already exist: the router shows them itself when a navigation
  takes longer than 150 ms, so you rarely need this for the default look.
- Reacting once to a finished change: `onRouteChange()`.

## How it works

It reads an internal signal, so calling it inside JSX or an effect subscribes to it. It becomes `true` as a navigation
starts (before the page is ready) and `false` when the page is shown, the navigation failed or a newer navigation
replaced it. The flag covers the whole navigation, including the first 150 ms, so it flickers on fast navigations; if you
show something visible, add your own short delay. Level-by-level busy state is also on the outlets as `aria-busy`.

## Example

```tsx
import { navigating, Router } from "march/router";

function Shell() {
  return <div>
    {/* a quiet overlay while the next page is loading */}
    <div class="busy-dim" hidden={() => !navigating()} />
    <Router />
  </div>;
}
```

## Common mistakes

- Reading it once (`const busy = navigating()`) and expecting updates: call it where it is tracked, like in JSX
  `hidden={() => !navigating()}`.
- Showing a spinner for every instant navigation: it is `true` for the whole load, however short.
