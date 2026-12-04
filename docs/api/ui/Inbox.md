`Inbox` is a complete messaging inbox: a fast list of conversations on one side, the open conversation on the other,
and labels with counts in a sidebar or as chips. It fits mail, direct messages and support queues. Rows show the
sender, subject, the last line (or who is typing), time, unread weight and dot, star, pin, label chips and marks for
attachments and mentions; the open thread is a ChatThread with a ChatComposer under it.

## When to use

- A mail-like screen, a DM list with conversations, a support or moderation queue.
- One conversation only: **ChatThread** + **ChatComposer**. A plain list of people: **ListRow**s or **DataGrid**.

## How it works

`threads` is `{ id, from, subject?, snippet?, time, unread?, starred?, pinned?, labels?, attachments?, mention?, typing?,
messages? }[]`, newest first; pinned threads float to the top. The list is virtualized, so thousands of rows stay fast.

- **Views and search.** All, Unread, Starred and every label are views (`view` / `onViewChange`); the search box filters
  by sender, subject and snippet (`filter` changes how, `false` leaves filtering to you).
- **Actions.** Archive, read / unread, star, pin, label, snooze and delete work on one row, on the open thread or on a
  selection (checkboxes, shift ranges, the bulk bar). The rows change at once and your hook is called; a rejected
  promise brings them back. Rows can also be swiped on touch and dragged onto a label with a mouse.
- **The thread.** Opening a thread marks it read (`readOnOpen`), shows its `messages` or fetches them with `loadThread`,
  and offers quick replies. `onReply` sends; a rejection shows the message as failed with Retry.
- **Layout.** In a wide box the panes sit side by side (and a `details` pane can be a third column); below `stackBelow`
  the thread slides over the list with a back button.
- **Keys.** j / k move, o opens, x selects, e archives, s stars, u toggles read, r replies, / searches (all changeable).

## Props

- Data: `threads`, `labels`, `views`, `view`, `onViewChange`, `query`, `onSearch`, `filter`, `open`, `onOpen`.
- Hooks: `onArchive`, `onDelete`, `onRead`, `onStar`, `onPin`, `onLabel`, `onSnooze`, `onReply`, `loadThread`, `loadMore`.
- Behaviour: `readOnOpen`, `actions`, `threadActions`, `selectable`, `swipe`, `drag`, `keys`, `presence`.
- Layout and parts: `labelsAs`, `layout`, `stackBelow`, `sidebarFrom`, `details`, `detailsFrom`, `detailsOpen`,
  `suggestions`, `avatar`, `chips`, `star`, `trail`, `search`, `empty`, `timeFormat`, `thread`, `composer`.
- `texts`, `icons`, `motion`, `animations`, `label`.

## Example

```tsx
import { Inbox } from "march/composite";

function Support() {
  let $threads = api.tickets();
  return <Inbox threads={$threads} labels={queues} onArchive={(ids) => api.close(ids)}
    loadThread={(t) => api.messages(t.id)} onReply={(t, text) => api.reply(t.id, text)} />;
}
```

## Common mistakes

- A fixed-height parent is needed: the list scrolls inside the inbox, so give it a height (or a flex parent).
- Mutating thread objects in place: give a new array (and new objects) so the rows update.
