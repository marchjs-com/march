`devOverlayFeature` is the built-in layout feature behind `features={{ devOverlay: true }}`, a development aid. With it
on, pressing **Alt+Shift+L** draws a dashed outline around every region of the layout (nav, top, header, main, aside,
footer) and every page corner, and shows a small panel at the bottom of the screen that lists the regions this layout
renders and the features running now. Pressing the keys again hides it all. It helps answer "which region is this?"
and "is my feature actually running?" without opening the browser's dev tools. It is off by default.

## When to use

- While building or debugging a layout or a custom feature.
- Not in production: turn it on only in development builds or on your own machine.

## How it works

When it starts the feature adds a hidden panel (`role="note"`, labelled "Layout regions") to the page and listens for
`keydown` on the window. Alt+Shift+L toggles the `data-m-layout-debug` attribute on `<html>`; the layout's CSS outlines
the regions and corners while it is set. Each time the overlay is switched on, the panel text is written fresh:
`Layout · Regions: … · Features: …`, from `api.region()` and `api.features()`. It is not updated while open; toggle it
off and on to refresh. Stopping the feature removes the listener, the attribute and the panel. It is hidden when
printing. The feature has no options.

## Example

```tsx
import { Layout } from "march/ui";
import { Outlet } from "march/router";

// Only on a local dev server: Alt+Shift+L outlines the regions and lists the features.
const dev = location.hostname === "localhost";

export const App = () =>
  <Layout header={<strong>Acme</strong>} aside={<p>On this page</p>}
    features={{ devOverlay: dev, readingProgress: true }}>
    <Outlet />
  </Layout>;
```

## Common mistakes

- Shipping it on in production: the shortcut is harmless, but it is a hidden debug panel your users can open.
- Expecting the list to change live as features start or stop: it is drawn when the overlay opens; toggle to refresh.
- Using it in a Layout without regions: only `main` and corners exist, so there is little to outline.
