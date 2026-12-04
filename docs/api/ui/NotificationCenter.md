`NotificationCenter` is the bell in an app's top bar and everything behind it: an unread badge that rolls and pops, a
bell that swings when something new arrives, and a panel with filter tabs, day groups, threads stacked under their
newest item, unread dots, quick tools (read, archive, mute, snooze), swipe on touch, inline actions like Accept, infinite
loading, an empty state and a settings pane per kind and channel with quiet hours.

## When to use

- In-app notifications: likes, comments, mentions, follows, invites, system messages.
- A short-lived message about something that just happened: **Toast**. A banner on the page: **Alert**.
- The same list as a full page: `inline` puts the panel in the page without the bell.

## How it works

Give it `items` (`{ id, kind?, actors?, title?, text?, body?, time, read?, thread?, actions? }[]`) with `bind:items` (or a
signal) so it can write back, or `source="manager"` to show the NotificationManager inbox. Items are sorted newest first
and grouped by day (Today, Yesterday, This week, Earlier). Items of one `thread` stack under the newest ("+3 more").

- **Writes.** Opening an item, mark read / all read, archive, mute thread, snooze and inline actions all change the
  view at once and call your hook (`onRead`, `onReadAll`, `onArchive`, `onMute`, `onSnooze`, `onAction`); a rejected
  promise undoes the change.
- **Loading.** `loading` shows skeleton rows; `loadMore` is called when the end of the list comes into view.
- **Small screens.** Below `narrow` (640 px) the panel opens as a bottom sheet instead of a popover.
- **New arrivals.** The bell swings, the badge pops, and screen readers hear "3 new notifications" (grouped).

## Props

- Data: `items`, `setItems`, `source`, `loading`, `loadMore`, `hasMore`.
- Panel: `inline`, `open`, `setOpen`, `defaultOpen`, `onOpenChange`, `narrow`, `placement`, `closeOnOpen`.
- List: `filters`, `filter`, `onFilterChange`, `groupBy`, `groupLabel`, `stack`, `kinds`, `tools`, `swipe`, `snoozeFor`.
- Hooks: `onOpen`, `onRead`, `onReadAll`, `onArchive`, `onMute`, `onSnooze`, `onAction`.
- Settings: `preferences`, `setPreferences`, `onPreferencesChange`, `channels`, `quietHours`.
- Parts and texts: `bell`, `badge`, `badgeMax`, `header`, `footer`, `empty`, `renderItem`, `labels`, `color`.
- `announce`, `announceDelay`, `motion`, `animations` (`enter`, `leave`, `move`, `badge`, `bell`, `dot`, `expand`, `pane`).

## Example

```tsx
import { NotificationCenter } from "march/ui";

function TopBarBell() {
  let $items = notificationsFromServer();
  return <NotificationCenter bind:items={$items} onOpen={(n) => router.go(n.href)}
    onReadAll={() => api.readAll()} onArchive={(n) => api.archive(n.id)} loadMore={() => api.older()} />;
}
```

## Common mistakes

- A plain array without `setItems`: changes stay inside; use `bind:items` when your data must follow.
- Unstable ids: items are keyed by id; new ids replay the enter animation and break stacks.
- Putting a whole page inside `renderItem`: keep items short; open details through `onOpen`.
