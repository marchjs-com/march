`Picture` is the image element March components use wherever they accept "a cover", "a logo" or "an image": a card
cover, a project thumbnail, an avatar-like slot. Such a slot takes either a plain picture object
(`{ src, alt, width, height, srcset, sizes, loading }`, the kind of data an API returns) or a node you built yourself.
Picture turns the object into a well-behaved `<img>` (lazy loaded, decoded off the main thread, with its size reserved
so the page does not jump) and returns a node unchanged. You can also use it directly as a better default `<img>`.

## When to use

- Showing an image from data, or accepting "an image or my own node" in your own component: **Picture**.
- Images *and* video *and* audio from one URL, or a preview dialog: **Media** / `openMedia`.
- A decorative background image or video behind content: **Overlay**.
- A person's photo with initials as a fallback: **Avatar**.

## How it works

`Picture` runs once. If `source` is a node (anything that is not a picture object), it is returned as it is and no
other prop is used. Otherwise it returns one `<img class="m-picture">` whose attributes come from the props, falling
back to the fields of `source`: a prop you pass wins over the same field of the object.

- `src` and `alt` accept signals and update in place; the other attributes are set once.
- By default the image has `loading="lazy"` and `decoding="async"`. `loading="eager"` removes lazy loading and adds
  `fetchpriority="high"`: use it for the image people see first (the hero), never for images further down.
- `width` and `height` are written as attributes, so the browser reserves the right box before the file arrives.
  The stylesheet keeps the image `max-width: 100%; height: auto`, so it never overflows its container.
- `fit="cover"` / `"contain"` make the image fill its parent's box (`width` and `height` 100 %) with that
  `object-fit`. The parent must have a size.
- If the file fails to load, `onError` is called and, when `fallback` is given, the `<img>` is replaced by a
  `<span class="m-picture-fallback" role="img">` holding the fallback and named by `alt`. The swap is final.
- `alt` is always written; it is `""` when neither the prop nor the object gives one.

## Props

- `source` — a picture object or a node. A node is returned unchanged.
- `src` — image address; accepts a signal.
- `alt` — alternative text; `""` marks a decorative image. Accepts a signal.
- `width` / `height` — intrinsic size in pixels; reserves the space.
- `srcset` / `sizes` — responsive sources and their display widths (the `<img>` attributes).
- `loading` — `"lazy"` (default) or `"eager"` (also `fetchpriority="high"`).
- `fit` — `"cover"` or `"contain"` to fill the parent's box. Default: natural size, never wider than the box.
- `fallback` — text or a node shown instead of the image when it fails to load.
- `class` — extra classes on the `<img>`. Any other attribute (`id`, `draggable`, `data-*`) passes to it.

## Events

- `onLoad(event)` — the image has loaded.
- `onError(event)` — the image failed to load (called before the fallback is shown).

## Example

```tsx
import { Picture, type PictureSource } from "march/ui";

// a card that takes data or a ready node for its cover
function ProjectCard(props: { cover: PictureSource | Node; title: string }) {
  return <article class="project">
    <div class="project-cover">
      <Picture source={props.cover} fit="cover" fallback="No preview" />
    </div>
    <h3>{props.title}</h3>
  </article>;
}

// the first image on the page: load it at once
const Hero = () => <Picture src="/media/hills.jpg" alt="Hills at dusk" width={1600} height={900}
  srcset="/media/hills-800.jpg 800w, /media/hills.jpg 1600w" sizes="100vw" loading="eager" />;
```

## Accessibility and keyboard

`alt` is always present: describe what the image shows, or pass `""` when it is decoration next to text that already
says it. The fallback keeps the same text as its accessible name. Picture is not focusable; wrap it in a link or
button when it should be clicked. Reserved width and height keep content from moving while images load.

## Common mistakes

- Setting `fit="cover"` on an image whose parent has no height: the parent collapses to the image's own height.
- Using `loading="eager"` everywhere: it slows down the image that matters. Only the first visible image.
- Expecting `width` or `srcset` to change later: only `src` and `alt` are live.
- Passing a node and other props together: with a node in `source`, every other prop is ignored.
