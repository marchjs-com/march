`cssVars(el, vars)` makes CSS custom properties (`--hue`, `--progress`) animatable. A custom property is just text to the
browser, so by default an animation of it flips halfway instead of gliding. `cssVars` registers each variable with a type
(`@property` through `CSS.registerProperty`), after which the browser interpolates it natively. It returns a target that the
motion engine can animate.

## When to use

- A single variable that drives many things in your CSS (a `--hue` that tints a whole card, a `--p` for a ring progress):
  **cssVars**; every rule that reads the variable follows the animation.
- A normal property of one element (`opacity`, `transform`): animate it directly.
- Numbers that are not CSS (a counter, a canvas): **animateValue**.

## How it works

`vars` maps a variable name to its **syntax** (`"<number>"`, `"<length>"`, `"<percentage>"`, `"<angle>"`, `"<color>"`) or to
`{ syntax, initial }`. When you give a plain syntax string, the initial value is chosen from it (`<color>` transparent,
`<length>` `0px`, `<percentage>` `0%`, `<angle>` `0deg`, anything else `0`). Each name is registered once for the document, with
`inherits: true`; registering a name again is ignored, so use one type per variable across the app. Where
`CSS.registerProperty` does not exist, the variable still changes but the browser cannot interpolate it.

The returned target is `{ el, [DRIVER] }`. Pass it to a `timeline()` step (`timeline().add(target, { "--hue": [0, 360] })`)
and the engine writes the variable on the element's inline style. It runs natively (WAAPI) when it can, so global speed,
"pause all" and reduced motion apply.

## Parameters and returns

- `el`: the element whose inline style receives the variable.
- `vars`: `Record<name, syntax | { syntax, initial }>`.
- Returns a `CssVarTarget`.

## Example

```tsx
import { cssVars, timeline } from "march/motion";

// CSS: .ring { background: conic-gradient(var(--c) calc(var(--p) * 1%), #0000 0) }
function Ring(props: { value: number }) {
  let ring!: HTMLElement;

  const target = (el: HTMLElement) =>
    cssVars(el, { "--p": "<number>", "--c": "<color>" });

  const play = () => {
    timeline()
      .add(target(ring), { "--p": [0, props.value], "--c": ["#e53", "#2b6"] }, { duration: 900, easing: "out" })
      .play();
  };

  return <div class="ring" bind:this={ring} on:click={play} />;
}
```

## Common mistakes

- Two different syntaxes for the same name: the first registration wins.
- Using a variable inside `calc()` with a unit-less number syntax and forgetting the unit in the CSS (`calc(var(--p) * 1%)`).
- Reading the variable in JavaScript while it animates: the value you read is from the style the engine wrote or computed.
