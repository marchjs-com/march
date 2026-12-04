# ZoomControl

A camera's zoom pills (.5 · 1× · 2 · 3). A tap jumps to a level with a small pop; press and drag across the pills opens
a fine dial, a log-scale ruler that slides under a needle, and the dial is a keyboard slider as well. The active pill
shows the exact value ("2.4×"). `pinchZoom(el, …)` adds the two-finger pinch to a viewfinder.

```tsx
let $zoom = 1
<ZoomControl value={$zoom} onChange={(v) => { $zoom = v; void cam.zoom(v) }} />
<ZoomControl value={$zoom} onChange={…} levels={[1, 2, 5]} max={cam.caps().zoom?.max ?? 5} />
pinchZoom(viewfinderEl, { get: () => $zoom, set: (v) => $zoom = v, min: 1, max: 5 })
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` | number / accessor | `1` | the zoom now |
| `onChange` | `(v) => void` | | tap, dial, keys (rounded to 0.1) |
| `levels` | `number[]` | `[0.5, 1, 2, 3]` | the pills, those within `min` / `max` |
| `min` / `max` | number | first level / `10` | |
| `dial` | `boolean` | `true` | press and drag opens the fine dial |
| `format` | `(v) => string` | "2.5×" | in the page's language |
| `label` | `string` | "Zoom" | name of the group and the dial |
| `motion` | `false` / `"none"` | | no pop, no glide |
| `class` | class value | | |

`pinchZoom(el, { get, set, min = 1, max = 10 })` → `stop`: two pointers on `el` scale the zoom from where the pinch
began (one finger is left alone; removed with the owner). It should become a behavior (`march/behaviors/pinch`).

## Accessibility

A `role="group"` named "Zoom". Each pill is a button with `aria-pressed` and a name like "2×". The dial is a
`role="slider"` (value text "2.4×"): it opens on keyboard focus; arrows step 0.1 (Shift ×10, mirrored in RTL), Home /
End go to the ends. Reduced motion: no pop, no dial glide.

## Composed of

—
