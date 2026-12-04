# NotificationCenter

The in-app notification center. A bell (IconButton) with an unread Badge whose number rolls and pops, and a bell that
swings when something new arrives; it opens the panel in a Popover (a bottom Drawer on narrow screens), or the panel
sits in the page with `inline`. The panel has filter tabs (All / Unread / Mentions / your own), day groups (Today /
Yesterday / This week / Earlier), threads stacked under their newest item ("+3 more"), unread tints and dots that shrink
away when read, mark one / mark all, hover tools and swipe (read, archive, mute thread, snooze), inline actions
(accept / decline), infinite loading with Skeleton rows, an empty state and a preferences pane (per kind: in-app / push /
e-mail, quiet hours) that slides in. Every write is optimistic and rolls back when your hook rejects.

```tsx
<NotificationCenter bind:items={$items} onOpen={(n) => go(n)} loadMore={older} onArchive={(n) => api.archive(n.id)} />
<NotificationCenter source="manager" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `items` | NotificationItem[] / accessor | — | `{ id, kind?, actors?, title?, text?, body?, time, read?, thread?, actions?, resolved?, icon? }` |
| `setItems` | `(items) => void` | — | set by `bind:items` |
| `source` | `"manager"` / Notifications | — | the NotificationManager inbox instead of `items` |
| `inline` | boolean | false | the panel in the page |
| `open` / `setOpen` / `defaultOpen` / `onOpenChange` | | | the popover (`bind:open`) |
| `filters` | `("all" \| "unread" \| "mentions" \| { id, label, kinds?, test? })[]` / false | all, unread, mentions | |
| `filter` / `setFilter` / `onFilterChange` | string | `all` | `bind:filter` |
| `groupBy` | `"day"` / false | `day` | |
| `groupLabel` | `(bucket, date) => node` | — | own day headings |
| `stack` | boolean | true | threads stack under their newest item |
| `kinds` | `{ [kind]: { label?, icon?, color? } }` | six built-in | new keys add kinds |
| `tools` | `("read" \| "archive" \| "mute" \| "snooze")[]` / false | all | hover / focus tools |
| `swipe` | boolean | true | end: archive, start: read / unread (mirrored in RTL) |
| `snoozeFor` | ms | 1 hour | |
| `onOpen` | `(item, e) => void` | — | marks it read; closes the popover (`closeOnOpen`) |
| `onRead` / `onReadAll` / `onArchive` / `onMute` / `onSnooze` / `onAction` | hooks | — | optimistic; a rejected promise rolls back |
| `loadMore` | `() => Promise<items \| void>` | — | at the end of the list; `[]` ends it |
| `hasMore` / `loading` | boolean | — | |
| `preferences` / `setPreferences` / `onPreferencesChange` | NotificationPreferences / false | — | `{ kinds: { [kind]: { inApp, push, email } }, quiet: { on, from, to } }` |
| `channels` | NotificationChannel[] | inApp, push, email | |
| `quietHours` | boolean | true | |
| `bell` | icon / `(ctx) => node` | bell | own trigger |
| `badge` | false / `(count) => node` | Badge | |
| `badgeMax` | number | 99 | |
| `header` / `footer` / `empty` / `renderItem` | nodes / functions | — | replace a part |
| `narrow` | media query / false | `(max-width: 640px)` | bottom Drawer below it |
| `placement` | Placement | `bottom-end` | |
| `announce` / `announceDelay` | boolean / ms | true / 1500 | new items read together |
| `labels` | NotificationLabels | — | every text |
| `motion` | boolean | true | |
| `animations` | `{ enter, leave, move, badge, bell, dot, expand, pane }` | — | each false, a preset, `{ duration, easing, stagger }` or `(el) => play(…)` |
| `color` | ColorToken | primary | unread tint and dots |
| `class` | string | — | on the root (`m-notif`; parts `m-notif-bell`, `-panel`, `-head`, `-tabs`, `-day`, `-item`, `-card`, `-tools`, `-prefs`) |

## Accessibility

The bell's name carries the count ("Notifications, 3 unread") and `aria-expanded`. The list is a `feed` of `article`s
(`aria-posinset` / `aria-setsize`, labelled by their text, described by their time) with one tab stop and arrow keys;
Enter opens, Delete archives; Escape closes the preferences, then the popover. Unread items say "Unread:" to screen
readers; new arrivals are announced together. Tools have names; Toggles in the preferences are named "Likes: Push".

## Motion

New items drop in from the top while the others glide down (FLIP), archived ones slide aside before they go, stacks
unfold, unread dots shrink away, the bell swings and the badge pops, the preferences pane slides over the list. Each
animation is replaceable or off (`animations`); reduced motion, global speed and pause apply.

## Composed of

IconButton, Button, Badge, CountRoll, Avatar, AvatarGroup, Popover, Drawer, Tabs, Skeleton, Empty, Toggle, TimeInput.
