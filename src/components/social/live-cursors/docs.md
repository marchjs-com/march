# LiveCursors

Other people's cursors over any container: a layer that fills its positioned parent (no pointer events, hidden from
screen readers) draws each remote cursor in the person's colour (the same as PresenceStack and Comment) with a name
tag, optional selection rectangles, click ripples and a cursor-chat bubble. Positions arrive at 10–20 Hz from any
channel you carry (the `cursors` prop or the `api`), and one spring on the shared motion clock glides every cursor to
its target, writing only `transform`, so fifty cursors stay cheap. Idle cursors fade; a cursor near the end edge flips
its tag inward. `trackCursor()` / `onLocalMove` turn your own pointer into throttled positions to send.

```tsx
<div class="board">
  <LiveCursors cursors={$cursors} onLocalMove={(p) => channel.send({ cursor: p })} />
</div>
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `cursors` | `{ id, name?, x, y, color?, shape?, height?, selection?, chat?, idle?, hidden?, clicks? }[]` | — | live; nodes are kept, only transforms move |
| `units` | `ratio` `px` | `ratio` | ratio: 0–1 of the container; px: already converted (pan / zoom) |
| `smooth` | boolean | true | glide on a spring; false jumps |
| `spring` | `{ stiffness, damping }` | 300 / 34 | |
| `idleAfter` | ms | 6000 | fade after no move (0: never) |
| `shape` | `pointer` `caret` | `pointer` | for cursors that do not say |
| `caretHeight` | px | 20 | |
| `blink` | boolean | true | carets blink |
| `tags` | boolean / `(cursor) => node` | true | name tags |
| `pointer` | `(cursor) => node` | arrow | your own pointer drawing |
| `selections` | boolean | true | selection rectangles |
| `ripples` | boolean | true | click ripples (a `clicks` counter or `api.click`) |
| `chat` | boolean | true | cursor-chat bubbles |
| `palette` | ColorToken[] | eight peer colours | |
| `colorOf` | `(cursor) => ColorToken` | — | |
| `onLocalMove` | `(pos \| null) => void` | — | your pointer over the container, throttled |
| `onLocalClick` | `(pos) => void` | — | your press |
| `throttle` | ms | 50 | |
| `area` | `() => Element` | parent | where your pointer is measured |
| `announce` | boolean | false | joins, leaves and chat read politely |
| `labels` | `{ joined, left, said }` | — | announced texts |
| `motion` | boolean / `"none"` | true | |
| `enter` | NamedMotion | pop | a cursor appearing |
| `leave` | NamedMotion | shrink | a cursor going |
| `ripple` | NamedMotion | growing ring | the click ripple |
| `api` | `(api) => void` | — | `peerCursor(id, pos \| null)`, `click(id, at?)`, `say(id, text)`, `remove(id)`, `clear()`, `ids()` |
| `class` | string | — | on the layer (`m-cursors`; parts `m-cursor`, `-arrow`, `-caret`, `-tag`, `-chat`, `-rect`, `-ripple`) |

`trackCursor(area, { onMove, onClick, throttle, units })` is the same local tracking for any element; it returns stop.

## Accessibility

The layer is decorative (`aria-hidden`, no pointer events): it never takes focus or clicks from the content under it.
With `announce`, joins, leaves and chat messages are read politely ("Ayşe joined", "Ayşe: hi").

## Motion

One spring per frame on the shared clock glides every moving cursor (compositor-only `transform`); cursors pop in,
shrink out, ripple on clicks, carets blink and idle cursors fade. Each is replaceable or off; with motion off or the
global speed at 0 cursors jump; reduced motion applies.

## Composed of

Nothing: a layer of its own drawings.
