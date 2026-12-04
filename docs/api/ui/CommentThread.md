`CommentThread` is a complete comment section built from `Comment`: nested replies, pinned comments at the top,
resolved threads folded into one line, long reply lists folded behind "View 4 more replies", a sort switch, a count that
rolls, and a composer with @mention suggestions. You give it a flat list of comments and your hooks; it shows every
action at once (optimistic) and undoes it when your hook rejects.

## When to use

- Comments under a post, an article, a product, a photo; review threads on a document or a design.
- A single comment: **Comment**. A chat: **ChatThread** with **ChatComposer**.

## How it works

`comments` is a flat array; a reply names its `parentId`. Use `bind:comments` (or a signal) so the thread can write
changes back; a plain array is kept inside as the starting list. Top-level comments are ordered by `sort` (`"oldest"`,
`"newest"` or `"top"`: most reactions), pinned ones first; replies are always oldest first. Replies indent on a guide
line up to `maxDepth` levels; deeper replies stay at the last level so narrow screens never run out of room.

- **Sending.** With `me` and `onSend` a composer appears (bottom by default). Pressing Send (or Ctrl/Cmd+Enter) adds a
  pending comment at once and calls `onSend(text, parentId)`. Return the saved comment to replace it, or nothing; a
  rejected promise marks it failed with Retry. Reply opens the same composer under a comment; Escape closes it.
- **Mentions.** People in `mentions` are suggested as chips after "@" and picked out in comment bodies.
- **Reactions, pins, resolve, delete.** `onReact`, `onPin`, `onResolve` and `onDelete` change the list first and call
  your hook; a rejection puts the list back. Pin and Resolve appear in the "⋯" menu of top-level comments, Delete on
  your own comments (with their replies).
- **New arrivals.** Comments that appear while the thread is open (from others) slide in, flash once and are announced.

## Props

- `comments`, `setComments`, `me`, `onSend`, `onReact`, `onPin`, `onResolve`, `onDelete`.
- `sort` (`bind:sort`), `sorts` (the switch's choices, or false), `maxDepth` (3), `collapseAfter` (2).
- `mentions`, `composer` (`"bottom" | "top" | false`), `header` (false or `(count) => node`), `empty`, `renderComment`.
- `highlightNew`, `announce`, `labels`, `commentLabels`, `motion`, `enter`, `leave`.

## Example

```tsx
import { CommentThread } from "march/ui";

function PostComments(props: { postId: string }) {
  let $comments = loadComments(props.postId);
  return <CommentThread bind:comments={$comments} me={currentUser} mentions={team}
    onSend={(text, parentId) => api.post(props.postId, { text, parentId })}
    onReact={(c, emoji, on) => api.react(c.id, emoji, on)} onDelete={(c) => api.remove(c.id)} />;
}
```

## Common mistakes

- Passing a plain array and expecting your variable to change: use `bind:comments` or a signal.
- Returning nothing from `onSend` when the server assigns ids: return the saved comment so later actions use its id.
- Ids that change between loads: rows are keyed by id; unstable ids replay the enter animation.
