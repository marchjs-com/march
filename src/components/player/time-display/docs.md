# TimeDisplay

The clock of a player: "1:23 / 4:05", the time left ("−2:42"), only the time played, or both. A tap walks through the
modes (`toggle={false}` draws plain text); hours appear when the length reaches an hour; the digits are tabular, so
they never jitter. A live stream shows a LIVE badge instead. Reads a `player` (march/av) or `time` / `duration`.

```tsx
<TimeDisplay player={player} />
<TimeDisplay time={$t} duration={245} mode="remaining" toggle={false} />
<TimeDisplay player={player} bind:mode={$mode} modes={["total", "remaining"]} format={(s, o) => …} />
```

## Props

| Prop | |
|---|---|
| `player` | A MediaPlayer (march/av): reads `time()`, `duration()`, `live()`. |
| `time` / `duration` / `live` | The values without a player (seconds). |
| `mode` / `bind:mode` | `total` (default, "1:23 / 4:05"), `elapsed`, `remaining` ("−2:42"), `both` ("1:23 · −2:42"). |
| `onModeChange` | Called with the new mode after a tap. |
| `toggle` | A tap switches the mode (default `true`); `false`: plain text, a `timer`. |
| `modes` | The modes a tap walks through (default total → remaining → elapsed). |
| `format` | Your own clock text: `(seconds, { hours, remaining }) => string`. Default "1:23" / "1:02:03". |
| `hours` | Always show hours ("0:01:23"). |
| `separator` | Between elapsed and total (default " / "). |
| `liveBadge` | The LIVE badge: `true` (default), `false`, or your own node. |
| `size` | `sm`, `md` (default), `lg`. |
| `motion` | A mode change slides the digits in; `false` (or reduced motion) swaps at once. |
| `labels` | `{ elapsed, remaining, live, toggle }`: the spoken sentence ("{0} elapsed of {1}"), the live name, the hint. |
| `class` | Extra classes; other attributes go to the root. |

## Accessibility

- The visible digits are hidden from screen readers; the root carries one sentence as its name ("1:23 elapsed of
  4:05"), read when it gets focus. `aria-live` is off: a clock that changes every second must not talk.
- With `toggle` it is a native button (Enter / Space switch the mode, a title says so); without it a `timer`.

## Composed of

Button (the tappable clock, ghost), Badge (the LIVE badge, solid danger with a pulse).
