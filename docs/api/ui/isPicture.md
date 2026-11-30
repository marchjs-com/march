`isPicture(x)` tells a picture object apart from everything else. Many March components have a slot such as `cover`,
`image` or `logo` that accepts either data describing an image (`{ src, alt, width, height, … }`, a `PictureSource`)
or a ready node you built. Before drawing the slot, the component has to know which of the two it got: a picture
object is drawn with `Picture`, a node is inserted as it is. `isPicture` is that test, exported so your own components
can offer the same "data or node" slot with the same rule.

## Parameters

- `x` — any value: a slot's content, an API field, `null`.

## Returns

`true` when `x` is a non-null object that is not a DOM node and has a string `src`; otherwise `false`. It is a
TypeScript type guard, so inside `if (isPicture(x))` the value is typed as `PictureSource`.

| Value | Result |
|---|---|
| `{ src: "/a.jpg", alt: "…" }` | `true` |
| `{ src: "/a.jpg" }` (no `alt`) | `true` |
| an `<img>` element or any node | `false` |
| `"/a.jpg"` (a plain string) | `false` |
| `{ url: "/a.jpg" }`, `null`, `undefined` | `false` |

## Example

```tsx
import { Picture, isPicture, type PictureSource } from "march/ui";

// a slot that takes image data, a node, or a plain URL string
function Logo(props: { logo: PictureSource | Node | string; name: string }) {
  const l = props.logo;
  if (typeof l === "string") return <Picture src={l} alt={props.name} />;
  // data gets a default alt; a node is used as it is
  return isPicture(l) ? <Picture source={{ alt: props.name, ...l }} /> : l;
}
```

## Common mistakes

- Passing a URL string and expecting `true`: a string is not a picture object. Wrap it (`{ src: url }`) or pass it as
  `src`.
- Testing before the value arrived: an accessor is a function, so call it first (`isPicture(props.cover)` reads the
  getter; `isPicture($cover)` reads the signal).
