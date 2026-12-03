`TimeDisplay` is the clock of a player: "1:23 / 4:05", the time left ("-2:42"), only the time played, or both. A tap walks through the modes (`toggle={false}` draws plain text); hours appear when the length reaches an hour; the digits are tabular, so they never jitter. A live stream shows a LIVE badge instead.

## When to use

- Beside a `Seekbar` in any player.
- A standalone clock for a recording or a countdown, with `time` and `duration`.
- A different clock text: `clockText()` gives the same format for your own labels.

## How it works

Reads a `player` (from `march/av`), or `time` and `duration` (seconds, plain values or accessors). `mode` is `"total"` ("1:23 / 4:05"), `"elapsed"`, `"remaining"` or `"both"`; with `toggle`, a tap or Enter cycles through them. The text is made by `clockText()`, with hours forced on when the duration reaches an hour so both parts have the same shape. For screen readers it is a timer role with a spoken form of the time. A live stream (`player.live()` or `live`) replaces the clock with a LIVE badge.

## Props

- `player`: The player to read (march/av). Without it, `time` / `duration` / `live` are used.
- `time`: Current time in seconds (without a player).
- `duration`: Length in seconds (without a player).
- `live`: A live stream: shows the LIVE badge instead of the clock (without a player).
- `mode`: "total" (default, "1:23 / 4:05"), "elapsed", "remaining" ("−2:42") or "both" ("1:23 · −2:42"); `bind:mode`.
- `onModeChange`: Called with the new mode after a tap.
- `toggle`: A tap switches the mode (default true): false draws plain text.
- `modes`: The modes a tap walks through (default total → remaining → elapsed).
- `format`: Your own clock text: `(seconds, { hours, remaining }) => text`.
- `hours`: Always show hours ("0:01:23"); by default only when the length reaches one hour.
- `separator`: Between elapsed and total (default " / ").
- `liveBadge`: The live badge: true (default), false, or your own node.
- `size`: sm, md (default) or lg.
- `motion`: A mode switch slides the digits in; false (or reduced motion) swaps at once.
- `labels`: Own texts: `elapsed` ("{0} elapsed of {1}"), `remaining`, `live`, `toggle` (the hint).
- `class`: Extra classes on the root.

## Example

```tsx
import { TimeDisplay } from "march/player";

export const Clock = (p: { player: any }) => <TimeDisplay player={p.player} />;

// without a player: a fixed mode
let $t = 83;
export const Left = () => <TimeDisplay time={() => $t} duration={245} mode="remaining" toggle={false} />;
```

## Common mistakes

- Passing milliseconds: times are in seconds.
- Using it as a button without `toggle`: with `toggle={false}` it is only text and not focusable.
