`quietMedia()` answers "should heavy, purely decorative media stay off right now?". It returns `true` when the person
asked their system for less motion (`prefers-reduced-motion: reduce`), turned on data saving (`Save-Data`), or is on a
2G-class connection. `Overlay` uses it to skip background videos (the poster stays) and to draw animated canvases
only once. Use it the same way in your own code before you start something that costs bandwidth, battery or
attention and adds nothing essential: an autoplaying background video, a particle animation, a large decorative
download.

## Returns

`true` when any of these holds at the moment of the call, otherwise `false`:

- `matchMedia("(prefers-reduced-motion: reduce)")` matches;
- `navigator.connection.saveData` is true;
- `navigator.connection.effectiveType` is `"2g"` or `"slow-2g"`.

The Network Information API (`navigator.connection`) exists in Chromium browsers only; elsewhere only the
reduced-motion check applies. Outside a browser (tests, server rendering) it returns `false`.

## Example

```tsx
import { quietMedia, Picture, Media } from "march/ui";

// a decorative intro clip that falls back to a still image
function Intro() {
  if (quietMedia()) return <Picture src="/media/intro.jpg" alt="" width={1280} height={720} />;
  return <Media src="/media/intro.webm" kind="video" poster="/media/intro.jpg" controls={false} muted loop autoplay />;
}
```

## Common mistakes

- Expecting it to be live: it is a plain function, not a signal. It reads the settings when called; a component
  that decides once at creation keeps that decision until it is created again.
- Using it to hide content people need: it is for decoration only. Information must reach everyone.
- Treating it as the only reduced-motion check: CSS animations should still respect
  `@media (prefers-reduced-motion: reduce)` themselves.
