`DEFAULT_CROP` is the starting `CropState` of an `ImageCropper`: no zoom, no rotation, no mirror, the image centred
under a free (no fixed aspect) frame that covers 84% of the view on each side. It is the value `ImageCropper` uses when
you give no `value`, and what its Reset button returns to (keeping the chosen aspect).

## Shape

| Field | Value | Meaning |
|---|---|---|
| `zoom` | `1` | 1 is the smallest scale that covers the frame |
| `rotate` | `0` | degrees, any value |
| `flip` | `false` | mirrored horizontally |
| `x`, `y` | `0` | image centre offset from the frame centre, in frame widths / heights |
| `aspect` | `null` | width / height of the frame; `null` is free |
| `w`, `h` | `0.84` | the frame's size as a share of the view |

## When to use

- To start your own state: `{ ...DEFAULT_CROP, aspect: 1 }` for a square avatar crop.
- To save and restore a crop: store the state object (it is plain JSON) and pass it back as `value`.
- To implement a custom Reset: `{ ...DEFAULT_CROP, aspect: current.aspect }`.

## Example

```tsx
import { ImageCropper, DEFAULT_CROP } from "march/ui";

export function AvatarCrop(props: { src: string }) {
  // A square crop that starts zoomed in a little
  let $crop = { ...DEFAULT_CROP, aspect: 1, zoom: 1.5 };
  return <ImageCropper src={props.src} bind:value={$crop} aspects={false} />;
}
```

## Common mistakes

- Mutating `DEFAULT_CROP` itself: it is shared. Always spread it into a new object.
- Sending the state to a server and expecting pixel values: `x` and `y` are fractions of the frame, valid only together
  with the same image and frame size. To get the cropped pixels use `cropper.toBlob()` or `cropToCanvas`.
