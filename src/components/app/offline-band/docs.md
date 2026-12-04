# OfflineBand

A slim band that slides in from the page's edge when the app loses its connection, and turns green with "Back online"
for a moment when it returns, before it leaves. The connection comes from the ViewportManager (`viewport().online()`,
one listener for the whole app); `online` drives it yourself (a demo, a socket's own state). Optional: how many changes
wait to be sent, a retry button, the edge (top, bottom or inline) and the tone.

```tsx
<OfflineBand />                                                    // top of the page, the browser's connection
<OfflineBand position="bottom" queued={() => outbox.size} onRetry={() => sync()} />
<OfflineBand online={$online} position="inline" tone="warn" texts={{ offline: "No connection" }} motion="fade" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `online` | boolean / accessor | the ViewportManager | drive it yourself: `false` shows the band |
| `position` | `top` `bottom` `inline` | `top` | an edge of the page (of the nearest OverlayScope) in the toast layer, or where it is written |
| `tone` | `ink` `warn` `danger` `neutral` | `ink` | colour of the offline state; "back online" is always success |
| `queued` | number / accessor | — | changes waiting to be sent ("3 changes will be sent"); 0 hides the line |
| `onRetry` | `() => unknown` | — | adds a Retry button; a returned promise keeps it busy |
| `texts` | `{ offline, back, queued, retry }` | translated | own texts; `queued` may be `(n) => text` |
| `backFor` | ms | `2400` | how long "back online" stays; `0` leaves at once |
| `icon` | icon / node / `false` | a crossed-out signal | the offline icon (a pulsing dot sits on it) |
| `backIcon` | icon / node / `false` | check | the "back online" icon |
| `motion` | `slide` `fade` / `none` `false` / `(el, shown) => …` | `slide` | how it comes and goes; offline → back wipes the success colour in from the start edge |
| `onChange` | `(state) => void` | — | `"offline"`, `"back"`, `"hidden"` |
| `class` | class | — | |

## Accessibility

A polite live region (LiveStatus, visually hidden) says "You are offline" (with the queued line) and "Back online"; it
stays in place while the band comes and goes, so screen readers hear every change once. The band does not take focus;
its Retry button is a normal button. Colours: the ink, warn and danger bands carry text in their `--m-on-*-fill` colour.

## Motion

On the motion engine (`play`): the band slides from its edge (`expo`), leaves the same way, and the success colour wipes
across from the start edge (mirrored in RTL) while the new line rises. `motion="fade"` only fades, `false` / `"none"`
or reduced motion show and hide at once and still the pulse; your own `(el, shown) => …` replaces both (return a
promise: the band leaves the DOM when it settles).

## Composed of

Button, StatusDot, LiveStatus, Portal
