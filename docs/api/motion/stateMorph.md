`stateMorph` animates a button through the states of an action: idle, loading, success and error. When you set
`"loading"` the button narrows into a circle with a spinner; on `"success"` it turns green and draws a check mark; on
`"error"` it turns red, draws a cross and shakes; `"idle"` restores it. It gives the person clear, glanceable feedback
for "Save", "Send" or "Pay" without a separate toast or spinner component.

## When to use

- A button that starts one asynchronous action and should show the outcome right where the person pressed:
  **stateMorph**.
- A standard `Button` with `loading` is enough when you only need "busy": it already shows a spinner and disables itself.
- Messages that need words (what failed, how to retry): a toast or an inline message next to the button.

## How it works

You call `stateMorph(el, state, options)` whenever the state changes; the function does the animation and the
bookkeeping.

- The first call adds two children to the element: a visually hidden live region (`aria-live="polite"`) and an SVG icon
  holder (`.m-state-icon`). It remembers the original width and border radius, so `"idle"` restores them exactly.
- It sets `data-m-state="loading" | "success" | "error"` (removed for idle); `motion.css` uses it to hide the label,
  centre the icon and colour the button with the theme's success and danger tokens.
- `loading`: width and radius animate to a circle (its width becomes its height) and a spinner arc rotates endlessly; the button gets
  `aria-busy` and `aria-disabled`, so a second press is announced as unavailable (the click handler should also guard).
- `success` / `error`: the circle is kept, a check or cross is drawn stroke by stroke, and on error the button shakes.
- `idle`: it springs back to its natural width and the label returns.
- Screen readers hear the live region: translated "Loading", "Done" and "Failed" by default, or your own `labels`.
- Reduced motion: the engine ends non-essential animations at once, so the states change without movement, and
  confetti never runs.

It returns the `Playback` of the main size animation. The element is made `position: relative` if it was static. The
animation runs on the motion engine (global speed and pause apply).

## Parameters

- `el` — the button element.
- `state` — `"idle"`, `"loading"`, `"success"` or `"error"` (`ButtonState`).
- `options.duration` — ms of the morph, default 420.
- `options.confetti` — on a change to success, a burst of confetti from the button (loaded on demand from `march/fx`,
  colours from the brand tokens; skipped with reduced motion).
- `options.labels` — text announced to screen readers per state, e.g. `{ success: "Saved" }`.

## Returns

A `Playback`.

## Example

```tsx
import { stateMorph } from "march/motion";

function SaveButton(props: { save: () => Promise<void> }) {
  let btn: HTMLButtonElement;
  const run = async () => {
    stateMorph(btn, "loading");
    try {
      await props.save();
      stateMorph(btn, "success", { labels: { success: "Saved" }, confetti: true });
    } catch {
      stateMorph(btn, "error", { labels: { error: "Could not save" } });
    }
    // back to normal after a moment
    setTimeout(() => stateMorph(btn, "idle"), 1600);
  };
  return <button bind:this={btn} on:click={run}>Save</button>;
}
```

## Common mistakes

- Not guarding the click while loading: `aria-disabled` does not stop the handler; check the state yourself.
- Changing the button's text while it is in a state: the label is hidden by the state; restore it from `idle`.
- Never returning to `idle`: after an error the person cannot try again; schedule it or reset on the next press.
