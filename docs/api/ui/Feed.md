`Feed` is a social timeline: a vertical stream of posts that people scroll, pull down to refresh and keep scrolling to
load more. You give it the posts and a few callbacks; it draws each one as a PostCard inside a virtual list (only the
posts near the screen exist in the DOM, so a thousand posts stay fast), shows skeleton cards while content loads, offers a
"3 new posts" pill when something arrived above, and ends with an "all caught up" mark.

## When to use

- A timeline of posts, activity or updates with likes, comments and media: **Feed**.
- A long list of ordinary rows (tasks, contacts): **VirtualList** or **List**.
- A single post on its own page: **PostCard**.
- A chat conversation: **ChatThread**.

## How it works

`Feed` is controlled by your data: you own `posts` and update them; the feed only displays.

- `posts` is an array (or accessor) of `Post` objects: `{ id, author: { name, handle?, avatar?, verified? }, time, place?,
  text?, media?, likes, liked?, comments?, shares? }`. `id` is the list key, so keep it stable. A post that changes
  (a new `likes` count) updates in place.
- What the scroll area shows depends on three states: `loading` true gives skeleton cards (`skeletons`, default 3);
  no posts and not loading gives the empty state (a small Empty, or your `empty` node); otherwise the list.
- Infinite scroll: when the end of the list comes into view, `onLoadMore` is called (once at a time, only if it is given
  and `hasMore` is not `false`). While the returned promise is pending a skeleton card sits at the end. When it
  settles the list grows. Set `hasMore={false}` after the last page: then the end mark ("You're all caught up", four coloured dots) shows;
  `end={false}` removes it and `end` can be your own content. Leaving `hasMore` unset means "maybe more", so the end mark
  never shows.
- Pull to refresh: dragging the list down at its top calls `onRefresh`; the same handler also powers the keyboard Refresh
  button of the pull area. With no `onRefresh`, or while `loading`, pulling is off.
- New posts: when `newCount` is above 0 a primary pill ("3 new posts") floats at the top. Pressing it calls `onShowNew`
  (merge the waiting posts into `posts`) and scrolls the feed to the top. `newPill` can be `false`, or `(count) => content`
  for your own text; `newColor` colours it (default blue); `motion={false}` skips its entrance animation.
- `variant` is `"card"` (default: separate framed posts with a gap) or `"flat"` (edge to edge with dividers).
- Each post's buttons call `onLike(next, post)`, `onComment(post)`, `onShare(post)`, `onOpenMedia(index, el, post)` and
  `onAuthor(post)`; `menu` adds the "..." menu items and `clamp` limits post text to a number of lines with "more".
  `postProps` passes any other PostCard prop to every post, and `renderPost(post)` replaces the PostCard (`post` is an
  accessor).
- `label` names the feed for assistive technology (default "Feed"); `labels` rewrites the loading, empty, end and pill texts.

## Example

```tsx
import { Feed, type Post } from "march/ui";

export function Timeline() {
  let $posts: Post[] = [];
  let $loading = true;
  let $hasMore = true;
  let $newCount = 0;

  const page = async (before?: string): Promise<Post[]> => (await fetch(`/api/posts${before ? `?before=${before}` : ""}`)).json();
  page().then((first) => { $posts = first; $loading = false; });

  return (
    <Feed
      posts={$posts}
      loading={$loading}
      hasMore={$hasMore}
      newCount={$newCount}
      onLoadMore={async () => {
        const more = await page($posts[$posts.length - 1]?.id);
        $posts = [...$posts, ...more];
        $hasMore = more.length > 0; // false at the end: the "all caught up" mark appears
      }}
      onRefresh={async () => { $posts = await page(); }}
      onShowNew={() => { $newCount = 0; /* merge the waiting posts into $posts */ }}
      onLike={(liked, post) => fetch(`/api/posts/${post.id}/like`, { method: liked ? "POST" : "DELETE" })}
    />
  );
}
```

## Accessibility and keyboard

The list is a labelled virtual list ("Feed"); skeleton states are `aria-busy` with a loading label, and loading more is
a status region. Posts are articles with their own buttons, which are reached by Tab like any button. Pull to refresh is
a touch gesture; keyboard and screen reader users get a Refresh button from the pull area. The new-posts pill is a real
button placed first, so it is easy to find.

## Common mistakes

- Giving every post a new `id` on each refresh: the whole list is rebuilt and scroll position is lost. Use the server's id.
- Leaving `hasMore` unset and wondering why the end mark never appears: set it to `false` at the last page.
- Putting the feed in an element with no height: it is the scroll area, so its container needs a height (it fills 100% of it: a flex child or a
  fixed height).
