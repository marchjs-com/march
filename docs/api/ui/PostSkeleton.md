`PostSkeleton` is a grey, shimmering placeholder in the shape of a post: a round avatar, two lines for the name and time,
an optional photo block and two lines of text. Show it where a post will appear while its data is still on the way, so
the page keeps its shape and nothing jumps when the real post arrives.

## When to use

- You write your own list of PostCards and need loading placeholders: `Array.from({ length: 3 }, () => <PostSkeleton />)`.
- You use **Feed**: it already draws skeleton cards while the first page loads and while the next page loads, and passes the
  same `variant` you gave the feed. You do not add them yourself.
- Placeholders for other shapes: **Skeleton** (lines, circles, blocks), which PostSkeleton is built from.

## How it works

`PostSkeleton` is a static element: no signals, nothing to clean up. It renders a `div` with the card or flat post look,
`aria-hidden="true"` (it carries no information for assistive technology; announce the loading state on the
container instead, as Feed does with `aria-busy` and a label) and these parts: a circular Skeleton with a two-line
Skeleton beside it, an optional block Skeleton for the photo, and a two-line Skeleton for the text.

- `media` - draws the photo block. Default true; `false` gives a text-only post placeholder (Feed alternates, so
  the second skeleton has no photo and the stack looks like real content).
- `variant` - `"card"` (default) frames it like a card post, `"flat"` matches the edge-to-edge feed. Use the same variant as
  your posts so the placeholder and the final post have the same outline.

## Example

```tsx
import { PostSkeleton, PostCard, type Post } from "march/ui";

export function Posts() {
  let $posts: Post[] = [];
  let $loading = true;
  fetch("/api/posts").then((r) => r.json()).then((list) => { $posts = list; $loading = false; });

  return (
    <div aria-busy={$loading}>
      <If when={$loading}>
        {/* three placeholders, the middle one without a photo */}
        <PostSkeleton />
        <PostSkeleton media={false} />
        <PostSkeleton />
      </If>
      <For each={$posts} key="id">{(post) => <PostCard post={post} />}</For>
    </div>
  );
}
```

## Common mistakes

- Using it as the only loading signal for assistive technology: it is hidden from it; set `aria-busy` or a status message.
- Showing it forever when a request fails: replace it with an error or empty state.
