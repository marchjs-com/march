`PullToRefresh` is a scroll area that reloads its content when the person pulls its top edge down, the gesture people
know from mobile feeds and inboxes. While the list is scrolled to the very top, dragging down (with a finger, a pen or
the mouse) moves the content with the finger and lowers a round indicator; past a threshold the indicator says
"Release to refresh", and on release your `onRefresh` runs while the indicator spins. When the returned promise
settles, the content springs back. Keyboard and screen-reader users get the same refresh through a "Refresh" button
that appears when it receives focus.

## When to use

- A feed, inbox or list on a touch screen whose newest items arrive at the top: **PullToRefresh**.
- A list that loads more at the bottom (infinite scroll): that is a different pattern; use an intersection trigger
  or a "Load more" **Button** at the end.
- Data that should refresh by itself: `query` with polling or a channel; pulling is for "check now".
- A desktop page: a visible refresh **Button** or **IconButton** in the toolbar is clearer than a pull gesture; you can
  keep both.

## How it works

`PullToRefresh` returns a `<div class="m-ptr">` that **is** the scroll area (`overflow-y: auto`, `block-size: 100%`), so
it needs a height from its parent. Inside are the indicator, the keyboard button, a hidden live region and
`.m-ptr-content` with your children.

- The gesture comes from the swipe behaviour on the vertical axis. A pull starts only when the area is scrolled to the
  top, it is not `disabled` and no refresh is running; presses inside inputs, textareas, selects and editable content
  are ignored. While the area is scrolled down, `touch-action` lets the browser scroll normally.
- The content moves at half the finger distance (1:2 resistance) up to `threshold`, then with a rubber band. The
  indicator follows, grows from 60% to full size, fades in and turns up to 270° as the pull approaches the threshold.
- Phases: `idle` → `pull` (moving, below the threshold) → `ready` (past it) → `refreshing` → `idle`. Releasing in
  `pull` springs back without refreshing. `onPhase` reports every change.
- In `refreshing` the indicator spins, the content rests at 80% of the threshold, the root gets `aria-busy="true"` and
  `onRefresh()` is awaited. Without `onRefresh` it spins for 600 ms. A rejected promise is caught (report the error
  yourself); the indicator still finishes. Then the content settles back to 0 over `settle` ms.
- The click that ends a mouse pull is swallowed, so releasing over a row does not open it.
- Running animations are cancelled when the component is removed.

## Props

- `onRefresh` — `() => unknown`: runs on release past the threshold and from the keyboard button. Return a promise to
  keep the indicator spinning until it settles.
- `threshold` — pull distance in pixels (after resistance) that triggers a refresh. Default `72`, minimum `24`.
- `disabled` — `true` (or an accessor) ignores pulls and disables the keyboard button.
- `onPhase` — `(phase) => void`, called on each phase change.
- `labels` — `{ pull, release, refreshing, refresh }`: the three announced states ("Pull to refresh", "Release to
  refresh", "Refreshing…") and the keyboard button's text ("Refresh"). Defaults are translated.
- `indicator` — `true` (default) the round indicator with a turning icon; `false` none; a function `(phase) => content`
  draws your own content inside the round indicator, re-run on every phase.
- `icon` — the glyph or node that turns inside the default indicator. Default: the refresh glyph.
- `settle` — duration of the spring back in ms. Default `260`; `false` or `0` snaps back.
- `refreshButton` — `true` (default) adds the keyboard "Refresh" button; `false` removes it (then offer another way to
  refresh).
- `class` — extra classes on the scroll area.
- `children` — the scrolling content.

## Events

- `onRefresh()` — the refresh itself (see above).
- `onPhase(phase)` — `"idle"`, `"pull"`, `"ready"` or `"refreshing"`, once per change. Use it for haptics or analytics.

## Example

```tsx
import { PullToRefresh } from "march/ui";
import { query } from "march/data";

type Post = { id: string; author: string; text: string };

function Feed(props: { api: { feed(o: { signal: AbortSignal }): Promise<Post[]> } }) {
  const posts = query(({ signal }) => props.api.feed({ signal }));
  // the area scrolls itself, so it gets a fixed height from its parent
  return <div style="height: 100dvh">
    <PullToRefresh
      onRefresh={() => posts.refetch()}
      labels={{ pull: "Pull for new posts", refresh: "Load new posts" }}
      onPhase={(phase) => { if (phase === "ready") navigator.vibrate?.(10); }}>
      <For each={posts() ?? []} key="id">{(p) =>
        <article class="post"><strong>{p().author}</strong><p>{p().text}</p></article>}
      </For>
    </PullToRefresh>
  </div>;
}
```

## Accessibility and keyboard

The pull gesture has a keyboard twin: a "Refresh" button positioned at the top of the area, invisible until it gets
keyboard focus, and disabled while a refresh runs. The current state is spoken through a polite, visually hidden live
region ("Pull to refresh", "Release to refresh", "Refreshing…"), and the area is `aria-busy` while refreshing. The
indicator is `aria-hidden`. With reduced motion the indicator still spins, because it reports work in progress.

## Common mistakes

- Giving the PullToRefresh no height: it grows with its content and never scrolls itself, so its own scroll position
  is always the top and a downward drag meant to scroll the page back up starts a pull instead. Put it in a parent
  with a fixed height.
- Placing it inside another scroll container that scrolls instead: the outer page scrolls and this area stays at the
  top. Let PullToRefresh be the scrolling element.
- Not returning the promise (`onRefresh={() => { posts.refetch(); }}`): the indicator stops before the data arrives.
- Turning off `refreshButton` without another refresh control: keyboard users can no longer refresh.
- Expecting `threshold` to be the finger distance: with the 1:2 resistance the finger travels about twice as far.
