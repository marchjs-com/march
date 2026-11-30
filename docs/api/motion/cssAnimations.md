`cssAnimations(root)` gives you a handle on the animations and transitions that plain CSS is running (`@keyframes`,
`animation:`, `transition:`). Browsers expose them through `getAnimations()`; this function collects the ones under a root
element (or the whole document) and returns a small controller to pause, play, finish, cancel or slow them down.

March also makes global motion settings reach CSS animations: the speed slider, "pause all" and reduced motion adopt a
`.spinner { animation: spin 1s infinite }` the same as an engine animation. `cssAnimations` is for when you want to control a
specific group yourself.

## When to use

- Pause or slow the CSS animations of one panel while a dialog is open: **cssAnimations(panel)**.
- Jump all running CSS transitions in a subtree to their end, for example before measuring layout: `.finish()`.
- Animations you start from code: use **animate**, which returns its own controls.

## How it works

The function takes a snapshot at call time: it calls `getAnimations({ subtree: true })` on the root (or on `document`) and
filters out the engine's own animations. Animations that begin later are not in the list; call `cssAnimations` again.
Pseudo-element animations (`::before`, `::after`) and View Transition snapshots are included.

The returned `CssControls`:

- `animations`: the `Animation[]` found.
- `pause()`, `play()`: pause or resume them.
- `finish()`: jump to the end. Endless animations (`infinite`) throw in the browser and are left alone.
- `cancel()`: remove their effect (the element goes back to its non-animated style).
- `rate(r)`: set the playback rate, multiplied by the global speed setting.

## Example

```tsx
import { cssAnimations } from "march/motion";

function Panel() {
  let $paused = false;
  let panel!: HTMLElement;

  const toggle = () => {
    $paused = !$paused;
    // Re-collect every time: new animations may have started since the last call
    const css = cssAnimations(panel);
    if ($paused) css.pause(); else css.play();
  };

  return (
    <section bind:this={panel}>
      <button on:click={toggle}>{$paused ? "Play" : "Pause"} background</button>
      <div class="shimmer" />
    </section>
  );
}
```

## Common mistakes

- Keeping the controller around and expecting it to include new animations; take a new one.
- Calling `cancel()` on a `transition`: the element jumps to its final style; `finish()` is usually what you want.
- Using it for animations started by `animate`: those are filtered out; control them through their `Playback`.
