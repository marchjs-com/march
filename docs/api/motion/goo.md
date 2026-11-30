`goo(el, options)` gives an element the **gooey** look: shapes inside it that come close to each other melt together
like drops of liquid, and separate again with a stretching neck. Menus whose buttons pour out of a toggle, loaders with
blobs that merge, and cursor trails use this effect. `goo` only applies the filter; it does not move anything. You move
the blobs (with `animate()`, a drag, a signal) and the filter makes their edges flow into each other.

## When to use

- Several same-coloured blobs that move near each other inside one container.
- A button "splitting" into two.
- Not for a single element or for blobs of different colours: the effect only reads as liquid when shapes of one colour
  overlap. For ripples and heat haze use `displace()`; for a plain blur-in use `filterBlur()`.

## How it works

The call builds an SVG filter, `blur → threshold → composite`, in a hidden zero-size `<svg>` placed right after the
element, and sets the element's inline `filter` to it:

1. A Gaussian blur (`blur` px) smears every child so nearby shapes overlap in their soft edges.
2. A colour matrix multiplies the alpha channel by `contrast` and subtracts an offset, turning the smooth gradient
   into a hard edge (a threshold). Where two blurred shapes overlap, the combined alpha crosses the threshold sooner, so
   the gap between them fills in: that is the "melting".
3. The original is composited back on top of the result, so colours stay sharp.

The filter is static: nothing animates inside it. It is removed by the function `goo` returns, which also restores the
element's previous inline `filter`.

## Parameters

- `el` (`Element`): the container. It needs a parent (the filter is inserted next to it), and the blobs should be its
  children. Give the container a transparent background: a background would be thresholded too.
- `options.blur` (px, default `10`): how far shapes reach for each other. Larger values merge from further away and
  round the corners; it should be a fraction of the blob size.
- `options.contrast` (default `20`): how hard the edge is. Lower values give a softer, fuzzier surface.

## Returns

`() => void`: removes the filter and its hidden `<svg>`, and restores the element's earlier `filter`.

## Example

```tsx
import { animate, goo } from "march/motion";

function blobs(box: HTMLElement) {
  const off = goo(box, { blur: 12, contrast: 22 });
  // Two circles drift toward each other and merge: the goo filter does the melting
  const [a, b] = Array.from(box.children);
  const opts = { duration: 1600, direction: "alternate", iterations: Infinity, easing: "in-out" } as const;
  const moveA = animate(a!, { transform: ["translateX(-40px)", "translateX(10px)"] }, opts);
  const moveB = animate(b!, { transform: ["translateX(40px)", "translateX(-10px)"] }, opts);
  // Cleanup runs when the container is removed
  return () => { moveA.cancel(); moveB.cancel(); off(); };
}

export function Metaballs() {
  return (
    <div class="box" use:blobs>
      <span class="ball" /><span class="ball" />
    </div>
  );
}
```

## Common mistakes

- Putting text or a photo inside: the threshold ruins it. Only use it on simple solid shapes.
- A container with a background colour: it gets blurred and thresholded with the rest.
- Forgetting the returned function: the hidden `<svg>` stays in the DOM and the old `filter` is not restored.
