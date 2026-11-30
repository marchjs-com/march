`previewFrame(src, title, className)` creates an `<iframe>` that may only show pages of your own site. It is how
**DevicePreview** draws its `src` page, exported for tool authors who need the same safe frame. March's `h()` and JSX
never create an `<iframe>` element, so this function is the one place in the library where a frame is made, and it
enforces the rule: any address whose origin differs from the page's is replaced by `about:blank`.

## When to use

- Inside March apps you rarely call it: pass `src` to DevicePreview instead, which also wires touch and device events
  into the framed page.
- Use it in your own preview or inspector component when you need a framed page of this site (a route rendered in
  isolation, a print view) with a reactive address.
- To show a page from another site, there is no March way: the rule is deliberate.

## Parameters

- `src` — the address, a string or an accessor (`() => $path`). Relative addresses resolve against the current page.
  `undefined`, an invalid address or another origin gives `about:blank`.
- `title` — the frame's accessible title, a string or an accessor. Screen readers announce it for the frame.
- `className` — the class written on the element (a plain string, not a class object).

## Returns

The `HTMLIFrameElement`. An effect (owned by the calling component) keeps its `src` and `title` in step with the
accessors; `src` is written only when the resolved address really changes, so the frame does not reload on unrelated
updates. Append it yourself, or return it from a component.

## Example

```tsx
import { previewFrame } from "march/ui";

function RouteFrame(props: { path: string }) {
  // reloads only when the resolved address changes; other origins stay blank
  const frame = previewFrame(() => props.path, () => `Preview of ${props.path}`, "route-frame");
  return <div class="route-frame-box">{frame}</div>;
}
```

## Common mistakes

- Passing `"https://example.com"` and seeing a blank frame: other origins are refused on purpose.
- Calling it outside a component or root: the effect then has no owner and is never disposed.
