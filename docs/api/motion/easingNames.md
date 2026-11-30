`easingNames()` returns the name of every easing the motion engine can currently resolve by name. It exists for user
interfaces that let a person choose an easing (a dropdown in a settings panel, an animation playground) and for tests
that check a theme registered the curves it promised.

## When to use

- Filling a `<select>` or a picker with the available easings.
- Checking that a name you are about to pass as `easing` exists, instead of letting `ease()` fall back silently.
- Looking for the right curve in the console while you design a motion.

To turn a name into a curve use `ease(name)`; to add your own name use `defineEasing(name, definition)`.

## How it works

The list is the engine's registry read at the moment you call it. It starts with the built-ins (`linear`, `in`, `out`,
`in-out`, `back`, `expo`, `ease`, `ease-in`, `ease-out`, `ease-in-out`, `easeOutQuart`, `spring`, `spring-soft`,
`spring-snappy`, `spring-wobbly`, `bounce`, `elastic`) and then contains everything added with `defineEasing()`, in the
order of registration. The older camelCase aliases (`easeOutCubic`, …) are accepted by `ease()` but are not listed
here, and CSS-style strings such as `"cubic-bezier(…)"` or `"spring(300, 20)"` are not names, so they are never listed.
Each call returns a fresh array; changing it does not change the registry.

## Returns

`string[]`: every registered easing name.

## Example

```tsx
import { defineEasing, easingNames, ease } from "march/motion";

// An app-specific curve, available by name everywhere from now on
defineEasing("snap", "cubic-bezier(.2, 1.4, .4, 1)");

export function EasingPicker() {
  let $name = "out";
  return (
    <label>
      Easing
      <select value={$name} on:change={(e) => { $name = (e.target as HTMLSelectElement).value; }}>
        {/* Read when the component is created: includes "snap" because it was registered above */}
        <For each={easingNames()}>{(name) => <option value={name()}>{name()}</option>}</For>
      </select>
      <output>{ease($name).css ?? "JavaScript only"}</output>
    </label>
  );
}
```

## Common mistakes

- Expecting the list to include `"easeOutCubic"` and the other legacy aliases: they work in `ease()` but are not names
  in the registry.
- Calling it once at startup and caching the result: curves registered later (by a theme or a lazy module) would be
  missing. Call it when you need the list.
