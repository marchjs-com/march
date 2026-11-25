# ZoomPan

A view that zooms and pans what is inside it: a photo, a canvas, a video frame. It fits the content at first (and
keeps fitting while the view resizes), the wheel zooms at the cursor (a trackpad pinch too), a drag moves the content,
two fingers pinch, a double-click switches between fit and 100 %. Fit and 100 % glide on a spring of the motion engine;
wheel, drag and pinch follow the hand at once. The content moves as one compositor transform. From 8× the pixels are
drawn sharp with a one-pixel grid on their borders.

```tsx
<ZoomPan contentWidth={4000} contentHeight={3000} bind:zoom={$zoom}><Picture src={url} alt="Hills at dusk" /></ZoomPan>
<ZoomPan bind:zoom={$zoom} wheel="scroll" drag={false} controls={["out", "percent", "in"]}>{canvas}</ZoomPan>
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `children` | node | — | the content (its natural size is read from an image, a video or a canvas) |
| `contentWidth`, `contentHeight` | number | read from the content | natural size in px |
| `zoom` / `bind:zoom` | number or `null` | `null` (fit) | 1 = 100 % |
| `min`, `max` | number | half the fit (≤ 50 %), `32` | |
| `fit` | `"contain" \| "cover"` | `"contain"` | what fit means |
| `controls` | boolean / `("out" \| "percent" \| "in" \| "actual" \| "fit")[]` | `true` | the zoom bar |
| `wheel` | `"zoom" \| "scroll"` | `"zoom"` | `scroll`: the wheel pans, Ctrl / ⌘ + wheel zooms |
| `drag` | boolean | `true` | `false`: a plain drag goes to the content (a brush); space + drag and the middle button pan |
| `pixelGrid` | boolean | `true` | the grid from 8× |
| `onZoom` | `(z) => void` | — | |
| `motion` | boolean | `true` | `false`: fit and 100 % jump |
| `api` | `(api) => void` | — | `zoom()`, `zoomTo(z, at?, animate?)`, `fit()`, `actual()`, `panBy(dx, dy)` |
| `labels` | `{ view, role, hint, bar, zoom, zoomIn, zoomOut, fit, actual }` | — | own texts |
| `class` | class value | — | on the root (`m-zp`) |

## Accessibility

The view is a focusable group described by its keys: + − zoom, 0 fits, 1 shows the actual size, arrows move the
content, space + drag pans. The zoom is announced (polite) once it settles ("Zoom 150%", in the page's language).
The zoom bar is a labelled toolbar; fit and 1:1 are toggle buttons (`aria-pressed`).

## Composed of

Toolbar, IconButton and Button (the zoom bar); the drag behavior's `track()` (one session per pointer: pan and pinch),
`arrowStep()`, the motion engine's `track()` spring (fit / 100 % glides; reduced motion and `motion={false}` jump),
`observeSize()` (refit).
