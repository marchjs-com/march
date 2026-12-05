# ShapeMorph

A picture, an avatar or a colour field whose outline flows from one shape into the next: `circle`, `square`,
`triangle`, `diamond`, `hexagon`, `star`, `blob`, `flower`. Every shape is sampled at the same angles, so the
clip-path morphs cleanly on the motion engine (`shapeMorph`), and a morph interrupted half-way goes on from the outline
on screen. It cycles through a list while it is on screen, follows a `shape` you set, or takes a shape while the
pointer is over it.

```tsx
import { ShapeMorph } from "march/animation";
import { Picture } from "march/ui";

<ShapeMorph shapes={["circle", "blob", "flower"]} size={160}><Picture src={photo} alt="" /></ShapeMorph>
<ShapeMorph shape={$done ? "star" : "circle"} color="brand-gold" label="Badge" />
<ShapeMorph shape="circle" hover="flower"><Avatar name="Ada" size="xl" /></ShapeMorph>
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `shape` | shape name | | controlled; a change morphs to it |
| `shapes` | shape names | all eight | cycled while on screen (without `shape`) |
| `interval` | ms | `2200` | each shape's stay in the cycle |
| `hover` | shape name | | while the pointer is over it |
| `size` | px · CSS length | `10rem` (children: theirs) | |
| `color` | colour token | accent | the field without children |
| `duration` | ms | `650` | one morph |
| `easing` | easing name | `"spring"` | |
| `label` | `string` | | accessible name (else decoration) |
| `onShape` | `(shape) => void` | | each new shape |
| `motion` | `boolean \| "none"` | `true` | `false`: changes at once, no cycle |
| `children` | node | | what is shaped |

`SHAPES` lists the names; `shapePolygon(shape)` gives the clip-path of one.

## Accessibility

The shape is decoration unless you give a `label`; what it holds (an image's `alt`, an avatar's name) is read as
usual. The cycle runs only while on screen and never under reduced motion; "Stop all" pauses a morph in progress.

## Composed of

No other component: a clipped box and the motion engine's `shapeMorph`.
