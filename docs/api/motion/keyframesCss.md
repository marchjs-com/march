`keyframesCss(options)` turns the animations registered with the motion engine into **one plain CSS string**:
`@keyframes` rules plus a ready class per animation. You can then play them without JavaScript at run time:
`<div class="m-anim-fadeUp">`. It is how a static page, a server-rendered email-like shell or a marketing page gets
the same named motions as the app, from a single definition.

## When to use

- Static pages, prerendered HTML or CSS-only components that should animate on load with no script.
- Writing the CSS to a file at build time (a build script calls `keyframesCss()` and saves the result), or injecting it
  in a `<style>` element at runtime.
- Playing animations from code with control (pause, seek, stagger): `animate(el, "fadeUp")`; this is for the
  fire-and-forget case.

## How it works

For every name (all registered ones, or the `names` you give) it writes:

- `@keyframes m-<name>`: the frames, converted to CSS. Numbers get `px` unless the property is unitless (`opacity`,
  `scale`, `z-index`, custom properties, …). A per-frame easing becomes `animation-timing-function` if it has a CSS form.
- `.m-anim-<name>`: the `animation` shorthand with the default timing (duration, easing, delay, iterations, direction,
  fill `both`). Without a duration the easing's natural duration is used (springs), else 300 ms. Springs and bounces get
  a `linear()` timing function, with a close cubic-bezier written first for browsers that lack `linear()`.
- `.m-anim-<name>:dir(rtl)`: for keyframes registered with a `mirror` (such as `slideInStart`), a rule that plays the
  mirror's `@keyframes` on right-to-left elements.
- Reduced motion: at the end, rules shorten every generated class to a 1 ms single pass, both for the system preference
  (`prefers-reduced-motion`) and the in-app setting (`<html data-m-reduced>`).

Presets (`preset("modalIn", "zoomIn", …)`) get only their class (with their own timing), pointing at the base's
`@keyframes`; so include the base name too when you pass `names`. Easings that exist only as JavaScript functions have
no CSS form and fall back to the default curve. Keyframes whose values are not plain strings or numbers are skipped.

## Parameters

`options` (optional):

- `names` (`string[]`): only these animations (default: everything registered).
- `prefix` (`string`, default `"m-"`): prefix of the keyframes and classes (`m-fadeUp`, `m-anim-fadeUp`).

## Returns

`string`: the CSS text (ends with a newline).

## Example

```ts
import { installPresets, keyframes, keyframesCss } from "march/motion";

installPresets();
keyframes("wiggle", { transform: ["rotate(-4deg)", "rotate(4deg)"] }, { duration: 160, iterations: 6, direction: "alternate" });

// Build step: write the CSS for the three animations a landing page uses
const css = keyframesCss({ names: ["fadeUp", "pop", "wiggle"] });
// -> "@keyframes m-fadeUp { 0% { opacity: 0; transform: translateY(16px) } … }\n.m-anim-fadeUp { animation: m-fadeUp 320ms … }\n…"
console.log(css);

// In the HTML: <h1 class="m-anim-fadeUp">Hello</h1>  (plays on load, no script)
```

## Common mistakes

- Passing a preset's name in `names` without its base: the class refers to a `@keyframes` that was not written.
- Expecting JavaScript-only easings (a custom function) to be reproduced: they fall back to the default curve.
- Generating the CSS at request time on every request: do it once at build or start-up and cache it.
