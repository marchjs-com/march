# Comment

One comment: the avatar in the author's colour (the same colour as in PresenceStack and LiveCursors), the name with a
VerifiedMark and a role badge, a relative time with the exact time in its tooltip, the body with @mentions picked out,
an "edited" mark, reaction chips whose counts roll, a "+" that opens a ReactionPicker, a Reply button and a "⋯" menu.
An optimistic comment on its way is dimmed ("Sending…"), a failed one offers Retry, and `highlight` washes it once in
the accent colour. CommentThread builds whole threads from it.

```tsx
<Comment author={{ name: "Ayşe", verified: true }} time={at} body="Great point @Mert" reactions={$reactions}
  onReact={(emoji, on) => toggle(emoji, on)} onReply={() => reply()} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `author` | `{ id?, name, src?, color?, verified?, role? }` | — | |
| `time` | Date / string / number | — | relative, exact in the title |
| `body` | string / node | — | @mentions in a string are picked out |
| `edited` | boolean | false | "edited" after the time |
| `reactions` | `{ emoji, count, mine? }[]` | — | chips under the body |
| `onReact` | `(emoji, on) => void` | — | makes the chips toggles and shows the "+" picker |
| `picker` | string[] / false | quick row | emoji of the "+" picker; false hides it |
| `onReply` | `() => void` | — | shows Reply |
| `menu` | MenuItem[] | — | the "⋯" menu (edit, pin, report…) |
| `actions` | node / `() => node` / false | — | more actions after Reply; false hides the row |
| `badges` | node | — | after the time (pinned, resolved…) |
| `avatar` | boolean / node | true | |
| `mentions` | string[] | every @word | which names count as mentions |
| `onMention` | `(name) => void` | — | mentions become link buttons |
| `pending` | boolean | false | dimmed, "Sending…" |
| `failed` | boolean | false | "Not sent." with Retry |
| `onRetry` | `() => void` | — | |
| `highlight` | boolean | false | flashes once each time it turns true |
| `size` | `md` `compact` | `md` | compact for replies |
| `labels` | CommentLabels | — | every text: edited, react, more, reply, sending, failed, retry, `reaction(emoji, count, mine)` |
| `motion` | boolean / `"none"` | true | |
| `enter` | NamedMotion | rise | the comment appearing (with `appear`) |
| `react` | NamedMotion | pop | a new reaction chip |
| `appear` | boolean | false | play `enter` on the first draw |
| `class` | string | — | on the root (`m-comment`; parts `m-comment-avatar`, `-head`, `-name`, `-time`, `-body`, `-mention`, `-reactions`, `-actions`) |

## Accessibility

An `<article>` named by the author; the time is a `<time datetime>`. Reaction chips are toggle buttons
(`aria-pressed`) whose names say the emoji, the count and whether you reacted. Sending is a status, a failure an alert.

## Motion

New reaction chips pop in, counts roll (CountRoll), `highlight` fades an accent wash out over 1.6 s, `appear` plays
`enter`. Each is replaceable or off; reduced motion, global speed and pause apply.

## Composed of

Avatar, VerifiedMark, CountRoll, ReactionPicker, Chip, Button, IconButton, Menu, Popover, Badge.
