`PAGE_VARIANTS` is the list of every ready-made page transition that `march/motion` ships on top of the basic `fade`,
`slide` and `scale`: ten `PageVariant` objects in a fixed order. Pass the whole list to `usePageTransitions` to make all of
them available to `meta.transition`, or use it to build a picker (a settings page, a demo, a design tool) that lists the
transitions by name.

## When to use

- Make every variant available without importing each one: `usePageTransitions(...PAGE_VARIANTS)`.
- Show the user or a developer the choices (a select that lists `v.name`): **PAGE_VARIANTS**.
- Use only some variants and keep the rest out of your code path: import the ones you need (`circle`, `cube`) and register
  just those.

## How it works

Each item is `{ name, frames }`. `name` is what you write in a route's `meta.transition`; `frames(side, dir, rtl, distance)`
returns the keyframes for the old page (`"out"`) or the new page (`"in"`), and the router plays them with the engine.
Registering means calling `definePageTransition(name, frames)`, which `usePageTransitions` does for you.

| Export | `name` | What happens |
|---|---|---|
| `circle` | `"circle"` | the new page opens as a circle from the pressed point |
| `wipe` | `"wipe"` | a straight wipe from the inline end (mirrored in RTL) |
| `stack` | `"stack"` | the new page slides over the old one, which sinks back |
| `cube` | `"cube"` | the pages are two faces of a turning cube |
| `flip` (exported as `flipPage`) | `"flip"` | a card turns over |
| `zoomThrough` | `"zoom-through"` | the old page grows past the viewer, the new one comes from far |
| `curtain` | `"curtain"` | opens from the middle outwards |
| `blinds` | `"blinds"` | eight strips open together |
| `pixelDissolve` | `"pixel"` | the new page appears cell by cell |
| `morphPage` | `"morph"` | the new page grows out of the pressed link or card |

Going back reverses every one of them. `wipe`, `stack`, `cube`, `flip` and `blinds` follow the text direction; `circle` and
`morph` start where the pointer last pressed. Registering a variant does not turn it on: a route has to name it, or you
pass its name as the `type` of `pageTransitions()`.

## Returns

A read-only array of `PageVariant`, `readonly PageVariant[]`.

## Example

```tsx
import { PAGE_VARIANTS, pageTransitions, usePageTransitions } from "march/motion";

// make every transition available by name
usePageTransitions(...PAGE_VARIANTS);
pageTransitions({ type: "fade" });

// a settings control that lists them
function TransitionPicker(props: { onPick: (name: string) => void }) {
  return <select on:change={(e) => props.onPick((e.currentTarget as HTMLSelectElement).value)}>
    <For each={PAGE_VARIANTS} key="name">{(v) => <option value={v().name}>{v().name}</option>}</For>
  </select>;
}

// a page module chooses one: export const meta = { transition: "cube" };
```

## Common mistakes

- Using the export name where the transition name is expected: it is `"zoom-through"`, `"pixel"`, `"morph"` and
  `"flip"`, not `"zoomThrough"`, `"pixelDissolve"`, `"morphPage"` or `"flipPage"`. Read `v.name`.
- Registering all ten when you use two: they live in one module so the code is shipped either way, but registration
  keeps the name table clean.
- Expecting registration to change the look of the app: until a route or `pageTransitions({ type })` names a variant,
  nothing changes.
