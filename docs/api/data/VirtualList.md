`VirtualList` shows a very long list while keeping only the rows near the visible area in the page. A feed of 100,000
posts scrolls as lightly as one of 20, because the rows you cannot see do not exist in the DOM: empty space above and
below stands in for them. Rows may have any height (a post with a photo next to a one-line post); each is measured
when it appears, and the list keeps the content steady when a row above you grows or shrinks. You give it the items
and a `render` function, it decides which rows exist.

## When to use

- Hundreds or more rows that people scroll through (feeds, chats, logs, search results, big pickers):
  **VirtualList**.
- A short list (a few dozen rows): a plain `<For>` is simpler and keeps browser find (Ctrl+F) working on every row.
- A table with columns, sorting and selection: **DataGrid** (it virtualizes its own rows).
- A ready social feed with posts, loading and pull to refresh: **Feed** (built on VirtualList).

## How it works

`VirtualList` renders a root `.m-vlist`, optional `header`, a window `.m-vlist-win` that holds the drawn rows, and an
optional `footer`. The window's top and bottom padding equal the heights of the rows that are not drawn.

- **Range:** on scroll, on resize and when items change, it computes which rows intersect the viewport plus `overscan`
  pixels above and below, using measured heights (and `estimate` for rows not measured yet). Reads and writes are
  batched on the motion engine's frame (`measure`), never once per scroll event.
- **Rows:** each drawn row is wrapped in a `.m-vlist-row` and created inside its own reactive root. A row is kept while
  its key stays in range; when it leaves the range it is disposed (its effects and listeners clean up).
- **Updates:** `render` receives `item` as an accessor. When `items` changes and a row with the same key is still
  drawn, its accessor is updated, so `item().likes` in your JSX updates in place instead of rebuilding the row. With
  the default index key a row belongs to a position, not to an item: when items move, the row at that position shows
  the new item but keeps its DOM state (focus, an open menu, a playing video) and its measured height.
- **Heights:** a `ResizeObserver` measures every row. If a row above the viewport changes height, the scroll position
  is corrected by the difference, so what you are reading does not jump. Heights of keys that left `items` are
  forgotten.
- **Scroll area:** `scroll="self"` (default) makes the list itself scroll; it needs a height from its parent (it is
  `height: 100%`). `scroll="parent"` uses the nearest scrolling ancestor (a panel, PullToRefresh, or the page).
- **End of list:** `onEndReached` fires when the viewport is within `endDistance` of the end, once per item count, so
  it does not fire again until more items arrive.
- Everything is disposed when the component leaves the page.

## Props

- `items` — the items: an array, signal or accessor. Replace the array to update; mutating it is not seen.
- `key` — `(item, index) => string | number`: a stable key. Default: the index. Give it for any list that changes.
- `render` — `(item, index, liveIndex) => node`: draws a row; `item()` follows updates of the same key. `index` is the
  position when the row was created; the third argument `liveIndex()` is an accessor that follows the row's current
  position when items move. Without `render`, a row shows the item's `title`, `label` or `name`, else the item as text.
- `estimate` — height in px assumed for rows not measured yet. Default 120. Close estimates mean less correction.
- `overscan` — px rendered beyond the viewport on both sides. Default 600.
- `gap` — px between rows. Default 0.
- `scroll` — `"self"` (default) or `"parent"`.
- `onEndReached()` — load more (infinite scroll). `endDistance` — px from the end that triggers it. Default 800.
- `header` / `footer` — nodes before and after the rows, inside the scroll area (a title, a loader, "No more posts").
- `label` — accessible name of the rows' container; may be an accessor.
- `role` — role of the rows' container. Default `"list"`. With another role (`"listbox"`, `"menu"`) the row wrappers
  become `presentation` and your rendered rows must carry the role, state and `aria-posinset` / `aria-setsize`.
- `id` — id of the rows' container (for a combobox's `aria-controls`).
- `api(handle)` — receives a handle once: `handle.scrollToIndex(i, "nearest" | "start" | "center")` scrolls a row into
  view (keyboard movement in a picker).
- `class` — extra classes on the root.

## Example

```tsx
import { VirtualList } from "march/data";
import { Spinner } from "march/ui";

type Post = { id: string; author: string; text: string; likes: number };

function Timeline(props: { load: (after?: string) => Promise<Post[]> }) {
  let $posts: Post[] = [];
  let $loading = false;
  let $done = false;
  const more = async () => {
    if ($loading || $done) return;
    $loading = true;
    const next = await props.load($posts.at(-1)?.id);
    $posts = [...$posts, ...next];   // a new array: the list sees it
    $done = next.length === 0;
    $loading = false;
  };
  void more();
  return <div style="height: 80vh">
    <VirtualList
      items={$posts}
      key={(p) => p.id}
      estimate={140}
      gap={8}
      label="Posts"
      onEndReached={more}
      // item is an accessor: a new like count updates this row in place
      render={(post) => <article class="post">
        <strong>{post().author}</strong>
        <p>{post().text}</p>
        <span>{post().likes} likes</span>
      </article>}
      footer={<div class="feed-end">{$loading ? <Spinner /> : $done ? "No more posts" : null}</div>}
    />
  </div>;
}
```

## Accessibility and keyboard

The rows' container is a `role="list"` (named by `label`) of `listitem`s that carry `aria-posinset` and
`aria-setsize`, so a screen reader can say "item 41 of 10,000" although only a window of rows exists. Header and
footer sit outside that list. Tab moves through focusable content in the drawn rows; the browser scrolls to follow
focus and the list draws the next rows. Rows that are not drawn cannot be found with the browser's in-page search.
For a picker, use `role="listbox"`, mark your rows `role="option"`, and call `scrollToIndex` as the active option
moves.

## Common mistakes

- No height for `scroll="self"`: the list grows to its full height and renders everything that fits, which can be all
  rows. Give the parent a height, or use `scroll="parent"` inside a scrolling container.
- Pushing into the array (`$posts.push(p)`): the list does not see it. Assign a new array.
- No `key` on a list that changes: rows and measured heights follow positions, so after a prepend each row keeps the
  DOM state and height of the item that used to be there, and the content jumps.
- Reading `item` without calling it (`post.text`): it is an accessor; write `post().text`.
- Relying on `index` after items move: it is the index at creation, not live; read `liveIndex()` (the third argument of
  `render`) for the current position.
- Calling `onEndReached` work without a guard: it fires once per item count, but your loader should still ignore calls
  while a request is running.
