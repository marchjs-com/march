# ModeDial

The camera's mode picker: a row of uppercase labels (PHOTO · VIDEO · PORTRAIT …) that slides so the active one sits
in the middle, accent coloured with a dot gliding under it. Tap a label, swipe the row (it follows the finger and
settles on the nearest label) or use the arrow keys.

```tsx
let $mode = "photo"
<ModeDial value={$mode} onChange={(v) => $mode = v}
  options={[{ value: "photo", label: "Photo" }, { value: "video", label: "Video" }, { value: "portrait", label: "Portrait", icon: user }]} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` | `string` / accessor | the first option | the active mode |
| `options` | `{ value, label, icon? }[]` / accessor | | in order |
| `onChange` | `(value) => void` | | tap, swipe, keys |
| `label` | `string` | "Camera mode" | the group's name |
| `dot` | `boolean` | `true` | the dot under the active label |
| `motion` | `false` / `"none"` | | the row jumps instead of sliding |
| `class` | class value | | |

## Accessibility

A `role="radiogroup"` of `role="radio"` buttons with one Tab stop (the active mode). ← → move and pick (mirrored in
right-to-left text), Home / End go to the ends. A swipe never steals a vertical page scroll. Reduced motion: the row
and the dot jump.

## Composed of

—
