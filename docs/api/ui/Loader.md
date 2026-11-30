`Loader` is the loading state of a whole area: a large turning ring with an optional line of text under it ("Loading
users…"), centred in a box at least 14rem high. Put it where a page, a panel or a card will show its content once the
data has arrived. Inline it takes the place of that content; with `overlay` it lies on top of content that is already
there (a table being refreshed) behind a translucent scrim. It is also a live region, so screen readers hear that
something is loading.

## When to use

- A page, tab or panel whose content is not there yet: **Loader**.
- The shape of the content is known (a list of cards, a profile): **Skeleton** feels faster, because nothing jumps
  when the data arrives.
- A small "busy" mark inside a button, a table cell or a line of text: **Spinner** (or Button's own `loading`).
- A bar that shows how much is done (an upload at 40%): **Progress**.
- The static screen of `index.html` before the app has started: that is `#m-boot`, removed with **bootLoader**.
- An async component under `<Try>`: Try already shows a loading state; pass a Loader as its `loading` when you want
  your own text.

## How it works

`Loader` runs once and returns a `<div class="m-loader" role="status" aria-live="polite">`. Inside it is a `Spinner`
(size `lg`, decorative, because the Loader itself is the status) and a `<span>` for the text.

- With `text` the span is visible (`.m-loader-text`). Without it the span is visually hidden (`.m-sr-only`) and holds
  `label`, or "Loading" translated to the app's locale, so a screen reader still hears it. The choice between visible
  and hidden is made once, when the Loader is created; the words themselves are live (`text={$step}`).
- The Loader fades in after a short delay (the theme's `--m-dur`). A request that finishes quickly removes it before
  it becomes visible, so the page does not flash. `fade={false}` shows it at once.
- `overlay` makes it `position: absolute; inset: 0` over the nearest positioned ancestor. Give that container
  `position: relative`, or the scrim covers something larger.
- It owns nothing that needs cleanup: no timers, no listeners. Removing it (when an `<If>` turns false) is all you do.

## Props

- `text` — visible text under the ring; a string or an accessor. Without it nothing is shown under the ring.
- `label` — the screen-reader text while there is no `text`. Default "Loading" (translated).
- `overlay` — `true` covers the nearest positioned container with a scrim (the surface colour at 70%). Default `false`.
- `spinner` — `true` (default) the built-in large Spinner; `false` no ring (only the text); a node (your logo, an
  animation) is drawn instead of the ring and hidden from assistive technology.
- `color` — one theme colour token for the ring (`"brand-orange"`, `"success"`). Default: the theme's spinner (several
  colours in a multicolour theme).
- `fade` — `true` (default) the delayed fade-in; `false` shows the Loader immediately.
- `class` — extra classes on the root.

## Example

```tsx
import { Loader } from "march/ui";
import { query } from "march/data";

function TeamPanel(props: { api: { team(o: { signal: AbortSignal }): Promise<{ id: string; name: string }[]> } }) {
  const team = query(({ signal }) => props.api.team({ signal }));
  // the section is the positioned container the overlay covers
  return <section class="team-panel" style="position: relative; min-height: 16rem">
    <If when={team.loading()}>
      {/* first load: the Loader takes the place of the list */}
      <Loader text="Loading the team…" />
      <Else>
        <For each={team() ?? []} key="id">{(m) => <p>{m().name}</p>}</For>
      </Else>
    </If>
    {/* a refetch: the old list stays visible under a scrim, without the delayed fade */}
    <If when={team.refreshing()}>
      <Loader overlay fade={false} label="Refreshing the team" />
    </If>
  </section>;
}
```

## Accessibility and keyboard

The root is `role="status"` with `aria-live="polite"`, so the text is announced when the Loader appears, after what
the reader is saying. The ring is `aria-hidden`; only the words are read. The Loader is not focusable and has no
keyboard behaviour. With `overlay`, the content underneath stays in the Tab order: if people must not use it while it
reloads, disable it or mark the region `aria-busy` yourself.

## Common mistakes

- Using `overlay` without a positioned container: the scrim stretches over the next positioned ancestor, often the
  whole page. Add `position: relative` to the element it should cover.
- Expecting `text` to switch from hidden to visible later: whether the text line is visible is decided at creation.
  Give `text` from the start (it may be an accessor whose words change).
- Showing a Loader for content whose layout you know: use Skeleton, so the page does not jump.
- Putting another Spinner with a label inside or next to a Loader: two statuses are announced. One is enough.
