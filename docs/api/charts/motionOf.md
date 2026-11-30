`motionOf` answers one question for one mark: "how should this mark animate right now?" You give it the chart's `animate`
prop and the mark's context (`index`, `key`, `phase`), and it returns the timing to play (`easing`, `duration`, `delay`),
or `null` when the mark should simply jump to its new state.

It is a building block for chart authors. The built-in charts call it through `tween` and `playMarks`; application code
sets `animate` on the chart instead.

## When to use

- A custom mark needs the same `animate` semantics as the built-in charts (booleans, easing names, options, per-mark
  functions, stagger): resolve it with `motionOf`.
- You want a mark to be animated by a whole tween: use **tween** or **playMarks**, which call `motionOf` for you.

## How it works

The `animate` prop is resolved in this order:

1. `false` or `null`: no animation, returns `null`.
2. A function is called with `ctx`; its result replaces the prop. `undefined` counts as `true` (charts animate by default).
3. A falsy result: `null`. `true` means no options; a string means `{ easing: string }`.
4. If the options set the current phase to `false` (`{ exit: false }` while `ctx.phase` is `"exit"`): `null`.
5. Otherwise the timing: `easing` (default `"spring"`), `duration`, and `delay`.

`duration` is only returned for timed easings or when you set one. Easings whose name contains `spring` or `bounce`
settle by themselves, so `duration` is `undefined` for them unless the options give one. A timed easing without
`duration` gets 600 ms. `delay` is `options.delay + options.stagger * index` (a negative index counts as 0), which is how
bars appear one after another.

Reduced motion is decided here, in this one place: when the visitor asks the system for reduced motion, `motionOf`
answers `null` and `tween` and `playMarks` jump to the new state.

## Parameters

- `prop` — an `AnimateProp` (already read with `animateOf` if it can be a signal).
- `ctx` — `{ index, key, phase }`: the mark's position among its siblings, its key, and `"enter"`, `"update"` or `"exit"`.

## Returns

`{ easing, duration?, delay } | null`.

## Example

```ts
import { motionOf } from "march/charts";

const how = { easing: "out", stagger: 50, exit: false };

motionOf(how, { index: 3, key: "d", phase: "enter" });
// { easing: "out", duration: 600, delay: 150 }

motionOf(how, { index: 3, key: "d", phase: "exit" });
// null: exit animation switched off

motionOf(({ key }) => (key === "total" ? "spring-wobbly" : false), { index: 0, key: "total", phase: "update" });
// { easing: "spring-wobbly", duration: undefined, delay: 0 }
```

## Common mistakes

- Treating `null` as "no `animate` given": it also means the visitor prefers reduced motion. Do the jump, do not
  substitute your own timing.
- Passing a signal as `prop`: read it with `animateOf` first.
