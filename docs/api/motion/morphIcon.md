`morphIcon(path, to, options?)` changes the shape of an SVG icon smoothly: play becomes pause, a hamburger menu becomes
a close cross, plus becomes a check mark. Instead of swapping two icons or cross-fading them, the one `<path>` is
reshaped point by point, which feels like the icon itself is alive. It uses the engine's `morphPath`, with a springy
default easing.

## When to use

- A toggle button whose icon reflects its state (play/pause, open/close, add/done): **morphIcon**.
- Changing a path into a different shape (any two `d` strings): **morphPath**, the lower-level function this one uses.
- Morphing the outline of an HTML element (circle to star): **shapeMorph**.
- A plain icon swap with no animation: just change the `d` or the icon.

## How it works

`to` is either the name of one of the built-in shapes in **MORPH_ICONS** (`"play"`, `"pause"`, `"menu"`, `"close"`,
`"plus"`, `"check"`, `"minus"`) or any path `d` string. The built-in shapes were all drawn the same way (three
four-point bars), so any two of them tween number by number without distortion. The path must be a filled shape in a
24 x 24 viewBox. Your own `d` works too: if its commands match the current path they are tweened directly, otherwise
both paths are resampled to the same number of points (72) and blended, which is fine for a one-off but can wobble.

The current shape is whatever the `d` attribute of the element is when you call. A path you start from must therefore
be set: give it `d={MORPH_ICONS.play}` first. At the end of the animation `d` is exactly the target. A newer
`morphIcon` / `morph` on the same path stops the running one, and the next morph starts from the shape on screen.
Defaults: `duration: 380`, `easing: "spring-snappy"`. Everything `animate` accepts can be overridden, and the global
speed, "pause all" and reduced motion apply.

## Parameters

- `path` - the SVG `<path>` element.
- `to` - a `MORPH_ICONS` name, or a `d` string. Any other text is used as a `d` string, so a mistyped name draws
  garbage (TypeScript catches it when you use the `MorphIconName` type).
- `options` - `AnimateOptions` (`duration`, `easing`, `delay`, `onComplete`, ...) and `points` (resample count for
  paths of different structure; default 72).

## Returns

A `Playback` that is already playing.

## Example

```tsx
import { MORPH_ICONS, morphIcon } from "march/motion";

function PlayToggle() {
  let $playing = false;
  let path: SVGPathElement | undefined;
  const toggle = () => {
    $playing = !$playing;
    // the same <path> turns into the other shape
    morphIcon(path!, $playing ? "pause" : "play");
  };
  return <button aria-label={$playing ? "Pause" : "Play"} on:click={toggle}>
    <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
      <path ref={(el) => { path = el; }} d={MORPH_ICONS.play} />
    </svg>
  </button>;
}
```

## Common mistakes

- Starting from a path with no `d` or with an unrelated one: the first frames jump. Set `d` to a `MORPH_ICONS` value
  first.
- Setting `d` reactively in the markup (`d={$playing ? ... }`) while also calling `morphIcon`: the two fight over the
  attribute. Let `morphIcon` own the `d` after the first draw.
- Forgetting the accessible label: the animation is decorative, the button still needs `aria-label` (the label belongs
  to the button, not to the path).
- Using a stroke-based icon: the built-in shapes are filled outlines; use `fill="currentColor"`.
