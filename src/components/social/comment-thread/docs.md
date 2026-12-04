# CommentThread

A whole discussion built from Comment: nested replies on a guide line (up to `maxDepth`; deeper ones stay at the last
level), pinned comments first, resolved threads folded into one line, long reply lists folded ("View 4 more replies"),
an oldest / newest / top sort and a count that rolls. The composer (Textarea + Send, Ctrl/Cmd+Enter) suggests people
after "@" as Chips; Reply opens the same composer under the comment. Sends, reactions, pins and resolves are optimistic
and roll back when your hook rejects; a failed send stays with Retry. New comments slide in and flash once, deleted ones
leave before they go.

```tsx
<CommentThread bind:comments={$comments} me={me} mentions={team}
  onSend={(text, parentId) => api.post({ text, parentId })} onReact={(c, emoji, on) => api.react(c.id, emoji, on)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `comments` | ThreadComment[] / accessor | — | flat: `{ id, parentId?, author, time, body, edited?, reactions?, pinned?, resolved?, pending?, failed? }` |
| `setComments` | `(list) => void` | — | set by `bind:comments` |
| `me` | CommentAuthor | — | author of new comments; no composer without it |
| `onSend` | `(text, parentId) => Promise<ThreadComment \| void>` | — | the saved comment replaces the optimistic one; a rejection marks it failed |
| `onReact` | `(comment, emoji, on) => unknown` | — | optimistic, rolled back on reject |
| `onPin` | `(comment, on) => unknown` | — | Pin in the ⋯ menu of top-level comments |
| `onResolve` | `(comment, on) => unknown` | — | Resolve / Reopen in the ⋯ menu |
| `onDelete` | `(comment) => unknown` | — | Delete for your own comments (with their replies) |
| `sort` | `oldest` `newest` `top` | `oldest` | top-level order (`bind:sort`); replies stay oldest first |
| `sorts` | CommentSort[] / false | all three | the sort switch in the header |
| `maxDepth` | number | 3 | nesting levels |
| `collapseAfter` | number | 2 | replies before "View N more replies" (0: all) |
| `mentions` | CommentAuthor[] | — | suggested after "@" and picked out in bodies |
| `composer` | `bottom` `top` / false | `bottom` | |
| `header` | false / `(count) => node` | title, count, sort | |
| `empty` | node / false | Empty | |
| `renderComment` | `(comment, ctx) => node` | Comment | ctx: depth, reply(), react(), menu |
| `highlightNew` | boolean | true | flash comments that arrive while open |
| `announce` | boolean | true | screen readers hear others' new comments |
| `labels` | CommentThreadLabels | — | every text of the thread |
| `commentLabels` | CommentLabels | — | texts of each Comment |
| `motion` | boolean / `"none"` | true | |
| `enter` | NamedMotion | slide | a new comment appearing |
| `leave` | NamedMotion | fade | a deleted comment leaving |
| `class` | string | — | on the root (`m-thread`; parts `m-thread-head`, `-list`, `-item`, `-replies`, `-folded`, `-composer`, `-suggest`) |

## Accessibility

A `<section>` named "Comments" with a heading whose count is read as "12 comments"; the list is a `feed` (busy while a
send is on its way); each comment is an `<article>` (Comment). Reply lists are groups with an `aria-expanded` toggle.
The composer's Textarea is named; Escape closes a reply box or the suggestions. Others' new comments are announced.

## Motion

New comments slide in and flash in the accent colour, deleted ones fade aside before they leave, counts roll. `enter`
and `leave` are replaceable or off; reduced motion, global speed and pause apply.

## Composed of

Comment, Avatar, CountRoll, Button, Chip, Badge, Textarea, Segmented, Empty.
