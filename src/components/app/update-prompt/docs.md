# UpdatePrompt

"A new version is ready" over `march/sw`. While the service worker has a new version waiting (`swState` is
`"update"`), a card floats into a corner of the page (or a band runs along an edge, or it sits inline): Reload switches
to it (`applyUpdate()`, which reloads once the new worker takes over), Later puts the prompt away for a while. Optional:
the version, a "what's new" list, and a progress bar while the new version installs. `state` and `onUpdate` drive it
without a service worker. It never reloads on its own: only the press of Reload does.

```tsx
<UpdatePrompt />                                                     // follows march/sw
<UpdatePrompt version="2.4" notes={["Faster search", "Dark mode for charts"]} snooze={10 * 60_000} />
<UpdatePrompt state={$state} progress={$pct} onUpdate={() => reloadApp()} variant="band" position="top" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `state` | `idle` `installing` `ready` / accessor | from `swState` | `ready` while a new version waits |
| `onUpdate` | `() => unknown` | `applyUpdate()` | what Reload does; a returned promise keeps it busy |
| `snooze` | ms / `false` | 30 minutes | how long Later (and Escape) puts it away; `false`: no Later button |
| `onSnooze` | `(until) => void` | — | when Later is pressed, with the time it comes back |
| `variant` | `card` `band` | `card` | a floating card, or a full-width strip |
| `position` | `bottom` `top` `inline` | `bottom` | an edge of the page (a card sits in the end corner) in the toast layer, or where it is written |
| `version` | string | — | shown beside the title ("Version 2.4") |
| `notes` | list of text / nodes | — | "What's new" behind a Disclosure |
| `notesOpen` | boolean | `false` | |
| `progress` | 0–100 / accessor | indeterminate | while installing |
| `texts` | `{ title, text, installing, reload, later, whatsNew, version(v) }` | translated | |
| `icon` | icon / node / `false` | sparkles | |
| `motion` | `slide` `pop` `fade` / `none` `false` / `(el, shown) => …` | `slide` | how it comes and goes |
| `class` | class | — | |

## Accessibility

The prompt is a region named by its title; it does not take focus away from what the user is doing. A polite live
region says "A new version is ready" once. Escape inside the prompt is Later. The progress bar is a `progressbar` with
its value (none while indeterminate).

## Motion

On the motion engine (`play`): the card rises from its edge and settles (`expo`), leaves quickly, and the icon turns in
when the new version becomes ready. `pop` scales in, `fade` only fades; `false` / `"none"` or reduced motion show and
hide at once; your own `(el, shown) => …` replaces both.

## Composed of

Button, Progress, Disclosure, LiveStatus, Portal
