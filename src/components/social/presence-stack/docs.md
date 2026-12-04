# PresenceStack

Who is here, at a glance: overlapping avatars, each in the person's own colour (a stable colour from the id, the same
one LiveCursors and Comment use), with a ring and a dot for online / idle / away / offline, a typing bubble and a
"viewing" / "editing" tag on hover. "+N" opens a Popover with everyone grouped by state and a Follow action. Joins pop
and slide into the stack, leaves shrink out (kept until their animation ends), a state change cross-fades the ring.
The people come from `peers` or from a PresenceManager.

```tsx
<PresenceStack peers={$peers} max={4} following={$follow} onFollow={(p) => $follow = p?.id ?? null} />
<PresenceStack presence={presence()} announce />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `peers` | `{ id, name, src?, state?, typing?, activity?, color? }[]` | — | live |
| `presence` | PresenceManager | — | its peers; `meta` gives name, src, typing, activity, color |
| `max` | number | 4 | avatars before "+N" |
| `size` | `xs` `sm` `md` `lg` | `md` | |
| `layout` | `stack` `row` | `stack` | row: side by side with name and activity |
| `sort` | boolean | true | present people first |
| `palette` | ColorToken[] | eight peer colours | the colours ids are hashed into |
| `colorOf` | `(peer) => ColorToken` | — | own colour per person |
| `ring` | boolean | true | state ring |
| `dot` | boolean / `(peer) => node` | true | state dot |
| `typing` | boolean / `(peer) => node` | true | typing bubble |
| `tag` | boolean / `(peer) => node` | true | name and activity tag |
| `more` | boolean / `(rest) => node` | true | the "+N" button |
| `row` | `(peer, ctx) => node` | — | a row of the "+N" list |
| `following` | string / null | — | the followed id (controlled) |
| `onFollow` | `(peer \| null) => void` | — | shows Follow; avatars become toggles |
| `onPeerClick` | `(peer) => void` | — | |
| `onOpenChange` | `(open) => void` | — | the "+N" panel |
| `announce` | boolean | false | screen readers hear joins and leaves |
| `labels` | PresenceLabels | — | states, activities, follow, title, `group(n)`, `more(n)`, `joined(name)`, `left(name)` |
| `motion` | boolean / `"none"` | true | |
| `enter` | NamedMotion | pop + slide, staggered | a join |
| `leave` | NamedMotion | shrink | a leave |
| `change` | NamedMotion | fade | the ring on a state change |
| `appear` | boolean | true | the first people pop in too |
| `class` | string | — | on the root (`m-presence`; parts `m-presence-item`, `-face`, `-ring`, `-dot`, `-typing`, `-tag`, `-more`) |

## Accessibility

A `group` named "6 people here"; each avatar is a button named "Ayşe, Online, editing, typing" (`aria-pressed` with
`onFollow`). One tab stop; arrow keys, Home and End move between avatars and the "+N" button (roving focus). The "+N"
list is grouped by state. With `announce`, joins and leaves are read politely.

## Motion

Joins pop and slide in with a stagger, leaves shrink out before they are removed, a state change cross-fades the ring,
the typing bubble pops. Each is replaceable (`enter`, `leave`, `change`) or off; reduced motion, global speed and pause
apply.

## Composed of

Avatar, StatusDot, TypingIndicator, Popover, Button.
