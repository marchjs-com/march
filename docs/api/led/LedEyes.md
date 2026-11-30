`LedEyes` draws a pair of eyes on an LED screen that feel alive. They blink, look left, right, up and down, go wide
with surprise, droop when sleepy, turn into happy arcs, frown or become hearts; left alone they blink every few
seconds and glance around, and they can follow the mouse pointer. On a screen of 10 rows or more a mouth can sit under
them, including a talking one. Use it to give a product a face: a robot assistant, a status mascot, a playful empty
state or a "thinking" indicator.

## When to use

- A character whose mood follows your app state (idle, listening, thinking, happy, error): **LedEyes**.
- Eyes as one scene among text and emoji on a sign: an `{ eye: "happy", mouth: "smile" }` scene in **LedBoard**.
- A plain loading indicator: `Spinner`; a fixed pixel face: **PixelSprite** `sprite="smile"`.

## How it works

`LedEyes` runs once. A face is a handful of numbers (gaze x / y, lid, eye size, pupil size, lid slant, happy, love);
each `expression` sets a target for them. On the motion engine's clock the gaze moves with a spring and blinks are a
short lid curve (down in 70 ms, up in 120 ms), so a new expression glides from wherever the eyes are instead of
jumping. Each step draws the face into one reused frame shown by an LedMatrix, which repaints only changed LEDs.

- `alive` (default on): a blink every `blinkEvery` ms (random between min and max) and a short glance in a random
  direction every few seconds. Glances and pointer following only move the eyes when the expression is neutral
  (`"open"` or `"blink"`) and `look` is not set.
- `look` overrides the gaze of any expression.
- `"blink"` blinks once when the expression becomes `"blink"`.
- `mouth="talk"` opens and closes the mouth continuously (the talking motion runs even with `alive={false}`).
- Off screen nothing runs; global motion speed and pause apply. Under reduced motion or `motion={false}` each
  expression shows at once, with no blinks, glances or talking.
- Pointer following listens to `pointermove` on the document while `follow` is on, reads the position once per frame,
  and removes the listener when `follow` turns off or the component is removed.

## Props

- `expression` — `"open"` (default), `"blink"`, `"closed"`, `"look-left"`, `"look-right"`, `"look-up"`,
  `"look-down"`, `"surprised"`, `"sleepy"`, `"happy"`, `"angry"`, `"sad"`, `"love"`.
- `look` — `{ x, y }` from −1 to 1 (left / up to right / down): where the pupils point. Either value may be left out.
- `mouth` — `"none"` (default), `"smile"`, `"grin"`, `"flat"`, `"sad"`, `"open"`, `"o"`, `"talk"`. Drawn only when the
  screen has at least 10 rows.
- `alive` — blink and glance on their own. Default `true`.
- `follow` — the eyes follow the pointer anywhere on the page. Default off.
- `blinkEvery` — `[min, max]` ms between automatic blinks. Default `[2200, 5600]`.
- `cols` — LEDs across (minimum 8). Default 32.
- `rows` — LEDs down (minimum 5). Default 12, or 16 when a mouth is set.
- `label` — accessible name; default describes the expression ("Eyes looking left", "Surprised eyes").
- `motion` — `false` or `"none"`: expressions apply at once, no automatic motion.
- `class` — extra classes on the root (it also carries `m-led-eyes`).
- `shape`, `gap`, `roundness`, `bloom`, `ghost`, `scanlines`, `color`, `panel`, `pitch` — the LED look, as on
  LedMatrix. The eyes use the screen color: pick it with `color` (`"blue"`, `"brand-pink"`…).

Every prop except `class` accepts a plain value or a signal.

## Example

```tsx
import { LedEyes } from "march/led";
import { Button } from "march/ui";

function Assistant(props: { ask: (q: string) => Promise<string> }) {
  let $mood: "open" | "look-up" | "happy" | "sad" = "open";
  let $talking = false;
  const run = async () => {
    $mood = "look-up";                                   // thinking: eyes roll up
    try {
      await props.ask("What's new?");
      $mood = "happy"; $talking = true;                  // answering
      setTimeout(() => { $talking = false; $mood = "open"; }, 2500);
    } catch {
      $mood = "sad";
    }
  };
  return <div class="assistant">
    <LedEyes expression={$mood} mouth={$talking ? "talk" : "smile"} follow color="blue" shape="tube" pitch={8}
      label={$mood === "look-up" ? "Assistant is thinking" : "Assistant"} />
    <Button variant="primary" on:click={run}>Ask</Button>
  </div>;
}
```

## Accessibility and keyboard

The screen is an image (`role="img"`) named after the expression, or your `label`; automatic blinks and glances are
not announced. Give a `label` that says what the face means in your app ("Assistant is thinking"). There is no
keyboard interaction. Motion stops under the user's reduced-motion setting; `alive={false}` makes a face that only
moves when you change it.

## Common mistakes

- Setting `expression="blink"` again to blink again: the value did not change, so nothing happens. Set another
  expression in between (or toggle `"open"` → `"blink"`).
- A mouth on a short screen: with fewer than 10 rows it is not drawn. Leave `rows` at its default or use 10+.
- Expecting `follow` or glances to move eyes with an expression like `"happy"`: they only act on neutral eyes.
- Wanting the eyes in another color through an `ink` prop: LedEyes has none; use `color`.
