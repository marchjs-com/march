`PostCard` draws one post of a social feed: the author (avatar, name, a verified mark, relative time and place), an
optional photo grid, an action row with a like button and rolling comment and share counts, and a caption that folds
after a few lines. A double tap on the photos likes the post with a large heart that pops and bursts in the brand
colours. It is only the view: you own the post data, and every action calls back so you can update it.

## When to use

- A feed or a profile grid of posts: **PostCard** (`variant="flat"` for a feed separated by dividers).
- The header of a profile page: **ProfileHeader**.
- A generic card with your own content: **Card**.
- Stories: **StoryViewer** (full screen) and **StoryRing** (the ring around an avatar).

## How it works

`post` is the whole content and may be a plain object or an accessor (`post={$post}` in March JSX is read live too), so
a new post object updates the card without redrawing the photos. Parts redraw only when what they show changes: the photo grid when the image
list changes (a like does not reload images), the header when the name, avatar, verified flag, time or place changes.

A `Post` is `{ id, author: { name, handle?, avatar?, verified? }, time, place?, text?, media?, likes, liked?, comments?,
shares? }`. `time` is a Date, an ISO string or a timestamp, shown relative ("5 min. ago"); the `<time>` element carries the exact ISO date.

- **Liking is optimistic and controlled by you.** The heart shows `post.liked` and `post.likes`. When it is pressed (or
  a photo is double tapped while not liked) the card calls `onLike(next, post)`; you update your data, and the heart
  and number follow. If you do not update, nothing changes.
- **Comments and shares** are ghost buttons that appear when you pass `onComment` / `onShare` or when the count is above
  0 (without a handler they are disabled). Counts roll when they change. "View all N comments" (`viewAll`) appears
  when `onComment` is given and there are comments.
- **Caption** is the author's handle (or name) in bold followed by `text`, folded to `clamp` lines (default 3, `0` never
  folds) with a "more" button; once opened it stays open.
- **Photos.** `media` is a list of items for the MediaGrid; `onOpenMedia(index, tile, post)` tells you which one was
  opened, so you can show a MediaLightbox. `doubleTapLike={false}` turns the gesture off.
- **Menu.** `menu` is a list of menu items; with items, a ⋯ button appears and each item's `onSelect` receives the post as
  its argument.
- `onAuthor` makes the author row a button (to the profile).

## Props

- `post` — the post. Required.
- `onLike`, `onComment`, `onShare`, `onOpenMedia`, `onAuthor` — callbacks, described above; each receives the post.
- `menu` — the ⋯ menu items. `variant` — `"card"` (default, framed) or `"flat"`.
- `clamp` (3), `doubleTapLike` (true), `avatar` (true), `viewAll` (true) — fold lines and switches.
- `time` — `true` (default, relative), `false`, or `(time) => content`.
- `labels` — own texts: `post(author)`, `verified`, `options`, `like`, `comments(count)`, `share(count)`, `more`,
  `viewAll(count)`.
- `verifiedIcon`, `placeIcon`, `commentIcon`, `shareIcon`, `menuIcon`, `bigHeart` — own icons or nodes; `false` hides
  the verified mark, the place pin or the large heart. `likeColor` — colour token of the liked heart (default pink).
- `class` — on the `<article>`.

## Example

```tsx
import { PostCard, type Post } from "march/ui";

function Feed() {
  let $post: Post = {
    id: "p1",
    author: { name: "Elif Demir", handle: "elif", verified: true },
    time: new Date(Date.now() - 5 * 60_000),
    place: "Izmir",
    text: "Sunday on the pier. Back here next weekend?",
    media: [{ src: "/img/pier.jpg", alt: "The pier at sunset" }],
    likes: 41, liked: false, comments: 6,
  };
  return <PostCard
    post={$post}
    // optimistic update: change your data and the heart follows
    onLike={(next) => { $post = { ...$post, liked: next, likes: $post.likes + (next ? 1 : -1) }; }}
    onComment={() => openComments($post.id)}
    onOpenMedia={(i, tile) => openLightbox($post.media, i, tile)}
    menu={[{ label: "Report", onSelect: (post) => report((post as Post).id) }]}
  />;
}
```

## Accessibility and keyboard

The card is an `<article>` named "Post by <author>" (`labels.post`). The like, comment, share, menu, "more" and
"View all" controls are real buttons with names; the comment and share names include the count. The large heart is decorative and
hidden from assistive technology. Double tap is a pointer shortcut only: the heart button does the same for keyboard
users.

## Common mistakes

- Mutating `post` in place: pass a new object so the card sees the change.
- Forgetting `onLike`: the heart cannot change the post, and a double tap only plays the heart animation.
- Expecting `labels` to translate the relative time: that comes from the `relative` pipe; use `time` for your own text.
