`registerVar` tells the browser what type a CSS custom property holds, so the property can be animated smoothly. Without
that, the browser treats a custom property such as `--hue` as an opaque string and an animation from `0` to `360` just
flips halfway through instead of counting up. `registerVar("--hue", "<number>", "0")` registers it once (through
`CSS.registerProperty`), and from then on the engine can hand the animation to the browser's native animation machinery.

## When to use

- You animate your own custom property (`--hue`, `--progress`, `--angle`) and its CSS also reads it with `calc()`,
  `hsl()`, `conic-gradient()` and so on: register it up front.
- You call `animate(el, { "--hue": [0, 360] })` with plain numbers, percentages, lengths, angles or colours: the engine
  guesses the type and calls `registerVar` itself; you do not need to.
- A property declared in CSS with `@property`: already typed; no call needed (a second registration is harmless).

## How it works

The call needs `CSS.registerProperty`, which modern browsers have. It returns `false` when it is missing (old browsers,
tests without a DOM); the engine then falls back to its JavaScript driver. A name is registered once per page: later
calls with the same name return `true` and change nothing, even with a different syntax, and a name already registered by
CSS `@property` or another bundle is accepted silently. Registration is global and cannot be undone, so use stable
names.

## Parameters

- `name` — the property, with its two dashes: `"--hue"`.
- `syntax` — a CSS type string: `"<number>"`, `"<percentage>"`, `"<length>"`, `"<angle>"`, `"<color>"`, `"*"` and so on.
- `initial` — the initial value as a string matching the syntax (`"0"`, `"0%"`, `"0px"`, `"0deg"`, `"transparent"`).
- `inherits` — whether children inherit the value (default `true`).

## Returns

`boolean`: `true` when the property is (now or already) registered, `false` when the browser cannot register properties.

## Example

```ts
import { registerVar, animate } from "march/motion";

// once, at startup: --hue is a plain number the CSS can use inside hsl()
registerVar("--hue", "<number>", "0");

// .badge { background: hsl(var(--hue) 80% 55%); }
animate(badgeEl, { "--hue": [0, 360] }, { duration: 4000, iterations: Infinity, easing: "linear" });
```

## Common mistakes

- Registering with the wrong syntax (`"<number>"` for a value like `20px`): the animation then does not interpolate.
- Expecting a second call with another syntax to change the type: the first registration wins.
- Skipping it for a property that mixes units: an animation from `0` to `10px` needs `"<length>"`, not a number.
