`FlipClock` draws a flip clock, the bedside clock whose number cards fall over as the time changes. Hours, minutes
and seconds are pairs of split cards; only the cards whose digit changed flip. Separators between the groups blink
once a second, and a 12-hour clock shows its AM / PM text on a small flap board in the page's language. The time is
the device's clock, another time zone's, or your own source, so it also works as a countdown or a match clock.

## When to use

- A big, glanceable time with character: a kiosk, a dashboard header, a waiting-room screen: **FlipClock**.
- A clock read by the angle of hands: **AnalogClock**.
- Any other number on flip cards (a counter): **Odometer** with `variant="flip"`.
- A time inside text: format a Date with `Intl.DateTimeFormat` (or March's pipes); it costs nothing and reads better
  in a sentence.

## How it works

FlipClock composes Odometer (`variant="flip"`, two cards per group, no frame) for the hours, minutes and seconds, and
SplitFlap for the 12-hour period. It only turns the time into numbers and keeps the beat.

- **The time.** On every beat it reads `time` (or `new Date()`) and splits it into hours, minutes, seconds and the day
  period in `timeZone`. A plain function as `time` is read again on each beat; a signal also updates the clock when it
  changes.
- **The beat.** A shared timer fires on each whole second, only while the clock is on screen.
- **12 or 24 hours.** `hour12` decides; without it the clock follows the habit of the page's language (12-hour for
  `en-US`, 24-hour for `tr`). The period text ("AM", "PM", or the language's own words) comes from `Intl`.
- **Cards.** Each group is an Odometer, so a changed digit flips on the motion engine in `duration` ms; at midnight the
  hour cards roll back from 23 to 00. `motion={false}` or reduced motion changes the cards at once and stops the
  blinking.
- The groups always read hours, minutes, seconds from left to right, also on a right-to-left page.

## Props

- `time` — your time: a Date, a timestamp in ms, or an accessor / signal of one. Default: the system clock.
- `timeZone` — IANA zone (`"Europe/Istanbul"`). Default: the device's.
- `hour12` — `true` for a 12-hour clock with the AM / PM flap, `false` for 24 hours. Default: the language's habit.
- `seconds` — show the seconds cards. Default true.
- `separator` — text between the groups. Default `":"`; `false` for none.
- `blink` — the separators dim on odd seconds. Default true.
- `size` — `"sm"` (24 px cards), `"md"` (40 px, default), `"lg"` (64 px), or the card height in px.
- `color` — theme colour token of the digits and the period letters. Default: the cards' white ink.
- `duration` — flip time of a card in ms. Default 420.
- `parts` — `{ separators, period, frame }` on or off.
- `motion` — `false` / `"none"`: no flipping, no blinking.
- `label` — accessible name before the spoken time. Default "Clock".
- `class` — extra class on the root (`m-flipclock`).

## Events

- `onTick(date)` — called once a second, while the clock is on screen, with the time shown.

## Example

```tsx
import { FlipClock } from "march/data";

function Countdown(props: { endsAt: number; onDone: () => void }) {
  // a duration shown as a UTC time: 01:05:09 means one hour, five minutes and nine seconds left
  const left = () => Math.max(0, props.endsAt - Date.now());
  return <FlipClock
    time={left}
    timeZone="UTC"
    hour12={false}
    size="lg"
    color="warning"
    label="Time left"
    onTick={() => { if (left() === 0) props.onDone(); }}
  />;
}
```

## Accessibility and keyboard

The clock is a `role="img"` named "<label>: <time>" with the time to the minute in the page's language, for example
"Clock: 14:05". The name changes once a minute and the cards are never read one by one. It is not focusable and has
no keyboard interaction. Under reduced motion the cards change without flipping and nothing blinks.

## Common mistakes

- Passing `time={new Date()}`: a fixed Date shows a fixed time. Leave `time` out, or pass a function or a signal.
- A countdown in the local time zone: a duration as a timestamp must be shown in `"UTC"`, otherwise your zone's
  offset is added.
- Expecting more than 23 hours in a countdown: the clock shows a time of day; for longer spans show days separately.
- Writing a city name in `timeZone`: it must be an IANA identifier.
