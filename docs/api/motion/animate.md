`animate(el, frames, options)` plays one animation on an element: fade it in, slide it, scale it, change its colour. It
is the everyday entry point of the March motion engine. The engine runs the animation with the browser's Web Animations
API (WAAPI) when the properties allow it, so `transform` and `opacity` animate on the compositor and keep moving even
when JavaScript is busy, and falls back to a shared frame clock where WAAPI cannot express the animation. Either way
the animation obeys the global motion settings: speed, "pause all", slow motion and the user's reduced-motion
preference.

## When to use

- A one-off effect on an element you hold a reference to (a badge pop, a highlight flash, a shake on a failed
  submit): **animate**.
- Enter and leave of an element that is created or removed by `<If>` / `<For>`: the `transition:` directive
  (`transition:fade`) uses the same engine and is shorter.
- Items of a list that appear, disappear and reorder: **animateList**.
- A number, a vector or a colour without a DOM target (a counter): **animateValue**.
- Many animations that must stay in sync (a sequence): the engine's `timeline()`; `animate` is one step of it.

## How it works

`animate` returns a **Playback** immediately and starts it (unless you pass `autoplay: false`). Nothing is reactive:
the animation does not read signals and does not re-run. If the element is removed, the animation simply ends.

- With a keyframe array (`[{ opacity: 0 }, { opacity: 1 }]`) or a property-indexed object (`{ opacity: [0, 1] }`) you
  describe the states and the engine fills in the timing.
- With a string you name keyframes registered with `defineMotion({ keyframes })`, for example `"fadeIn"`.
- Properties that only need the compositor (`transform`, `opacity`, `filter`) run natively. Animating `width` or `top`
  still works, but in development March warns once per property that it is not compositor-only.
- Reduced motion: unless you pass `essential: true`, an animation under reduced motion jumps to its end state instead
  of running. Use `essential` only for things that carry information, such as a progress indicator.
- An element without WAAPI (a test DOM) gets its final state at once, so code that awaits `finished` still works.

## Parameters

- `el` (`Target`): the target. Usually an element, but any target the engine has a driver for is typed and accepted as it
  is, with no cast: a plain object, a canvas 2D context (`canvas2d`), a CSS variable holder (`cssVars`), a list of
  targets; see `defineDriver`.
- `frames` (`Keyframe[] | PropertyIndexedKeyframes | string`): what to animate, as above.
- `options`:
  - `duration` (ms): defaults to the global default (240 ms, scaled by the motion character).
  - `delay`, `endDelay` (ms), `iterations` (`Infinity` loops), `direction`, `fill` (`"forwards"` keeps the end state).
  - `easing`: a CSS easing, a name registered in the engine (`"out"`, `"in-out"`, `"expo"`, `"back"`, `"spring"`,
    `"bounce"`...) or a function `(t) => number`. Default `"out"`.
  - `stagger`: ms between targets, or the function from `stagger()`, when you animate several targets.
  - `essential`, `autoplay`, `js` (force the JS path), `onUpdate(progress, time)`, `onComplete()`.

## Returns

A `Playback`: `play()`, `pause()`, `reverse()`, `seek(ms)`, `finish()`, `cancel()`, `playbackRate`, `currentTime`,
`progress()` and `finished`, a promise that resolves when the animation ends and also when it is cancelled. The
Playback is itself awaitable (`await animate(...)`).

## Example

```tsx
import { animate } from "march/motion";

function SaveButton() {
  let $busy = false;
  let badge!: HTMLElement;

  const onSave = async () => {
    $busy = true;
    await save();
    $busy = false;
    // Pop the badge in, wait for it, then fade it out again and keep the end state
    await animate(badge, [{ transform: "scale(.6)", opacity: 0 }, { transform: "none", opacity: 1 }],
      { duration: 280, easing: "spring", fill: "forwards" });
    await animate(badge, { opacity: [1, 0] }, { delay: 1200, fill: "forwards" });
  };

  return (
    <div>
      <button on:click={onSave} disabled={$busy}>Save</button>
      <span bind:this={badge} style={{ opacity: 0 }}>Saved</span>
    </div>
  );
}
```

`stagger(40, { from: "center" })` returns a delay function; pass it as `{ stagger: stagger(40) }` when you animate
several elements at once (`animate(listOfElements, ...)`).

## Common mistakes

- Leaving `fill` at its default `"none"` and wondering why the element jumps back: the style is only applied while the
  animation runs. Set `fill: "forwards"`, or write the final style yourself.
- Animating layout properties (`width`, `height`, `top`, `left`) in a long list. Prefer `transform` and `opacity`.
- Forgetting that `finished` also resolves on `cancel()`; check the playback state if it matters.
- Expecting the animation to run for users who prefer reduced motion. It jumps to the end unless `essential` is set.
