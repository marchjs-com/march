# Inbox

A messaging inbox for mail, direct messages or support. A virtualized list of threads (ListRow rows: Avatar or
AvatarGroup, sender, subject, snippet or a live TypingIndicator, time, unread weight and dot, star, pin, coloured label
Chips, attachment and mention marks), a SearchBox, views and labels with rolling counts as a sidebar or a row of chips,
multi-select with Checkboxes (shift ranges, select all) and a bulk bar that slides in, swipe actions on touch, rows
dragged onto a label, and a thread pane made of ChatThread + ChatComposer with quick-reply chips and optimistic sends.
Two or three panes side by side; in a narrow box the thread slides over the list with a back button.

```tsx
<Inbox threads={$threads} labels={labels} onArchive={(ids) => api.archive(ids)} onReply={(th, text) => api.reply(th.id, text)}
  loadThread={(th) => api.messages(th.id)} details={(th) => <ContactCard id={th.id} />} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `threads` | InboxThread[] | — | `{ id, from, subject?, snippet?, time, unread?, starred?, pinned?, labels?, attachments?, mention?, typing?, count?, messages?, suggestions? }` |
| `labels` | `{ id, name, color?, icon? }[]` | — | |
| `views` | `("all" \| "unread" \| "starred")[]` / false | all three | before the labels |
| `view` / `onViewChange` | InboxView | `all` | controlled |
| `query` / `onSearch` | string | — | debounced; the list filters itself |
| `filter` | `(thread, q) => boolean` / false | sender, subject, snippet | |
| `open` / `onOpen` | thread id | — | controlled |
| `readOnOpen` | boolean | true | |
| `onArchive` / `onDelete` / `onRead` / `onStar` / `onPin` / `onLabel` / `onSnooze` | hooks | — | optimistic; a rejected promise brings the rows back |
| `onReply` | `(thread, text) => Promise<message \| void>` | — | rejected: "failed" with Retry |
| `loadThread` | `(thread) => messages` | — | when a thread opens without `messages` |
| `loadMore` / `hasMore` | | — | infinite scroll with Skeleton rows |
| `actions` | InboxAction[] | archive, read, label, snooze, delete | the bulk bar |
| `threadActions` | InboxAction[] | archive, unread, star, delete | the thread header |
| `selectable` | boolean | true | checkboxes, shift ranges, bulk bar |
| `swipe` | `{ start, end }` / false | archive / read | touch |
| `drag` | boolean | true | rows onto a label or "starred" |
| `labelsAs` | `auto` `sidebar` `chips` / false | `auto` | |
| `layout` | `auto` `split` `stack` | `auto` | |
| `stackBelow` / `sidebarFrom` / `detailsFrom` | px | 720 / 1000 / 1180 | |
| `details` / `detailsOpen` | `(thread) => node` / boolean | — / true | the third pane |
| `suggestions` | `(thread) => string[]` / false | the thread's | quick replies |
| `avatar` / `chips` / `star` / `trail` / `search` / `empty` / `timeFormat` | parts | — | replace or turn off |
| `thread` | ChatThreadProps | — | passed to the open ChatThread |
| `composer` | ChatComposerProps / false | — | the reply box |
| `presence` | PresenceManager | — | typing per thread (`meta.typingIn`) |
| `keys` | `{ next, prev, open, select, selectAll, archive, reply, search, star, read, delete }` / false | j k o x mod+a e r / s u # | |
| `texts` | InboxTexts | — | every text |
| `icons` | InboxIcons | — | every icon |
| `motion` | boolean | true | |
| `animations` | `{ leave, enter, move, flash, read, star, bulk, pane, swap, chips }` | — | each false, a preset, timing or `(el, frames) => play(…)` |
| `label` | string | "Inbox" | accessible name |
| `class` | string | — | on the root (`m-inbox`; parts `m-inbox-side`, `-listpane`, `-head`, `-bulk`, `-row`, `-item`, `-thread`, `-details`) |

## Accessibility

A `region` named "Inbox"; the list is a `feed` of rows (one tab stop, arrow keys and j / k, Enter or o opens, x
selects, e archives, s stars, u toggles read, / searches). Selection checkboxes are named after the sender; the bulk
bar is a toolbar named "3 selected". Marks (pinned, mention, attachments) have names; every action result is said in a
polite status line.

## Motion

Archived rows fade aside while the rest glide up (FLIP), new threads drop in at the top and flash, read dots fade,
stars pop, the bulk bar and the panes slide. Each animation is replaceable or off (`animations`); reduced motion,
global speed and pause apply.

## Composed of

ListRow, VirtualList, Avatar, AvatarGroup, TypingIndicator, CountRoll, Chip, IconButton, Menu, Checkbox, SearchBox,
StatusDot, Empty, Skeleton, ChatThread, ChatComposer.
