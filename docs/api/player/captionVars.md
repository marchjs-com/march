`captionVars(p)` turns `CaptionPrefs` into the CSS custom properties that caption parts read: `--m-cap-scale`, `--m-cap-size`, `--m-cap-color`, `--m-cap-bg`, `--m-cap-edge` and `--m-cap-font`. Put the object in a `style` and everything inside follows the viewer's look.

## When to use

- You draw captions, lyrics or subtitle text of your own and want them to follow the viewer's settings.
- You scope a different look to one container (a preview): set the variables on that container only.
- Not for the box position (top or bottom): that is the `position` field, which your layout reads itself.

## Parameters

- `p`: a `CaptionPrefs`. Pass it through `cleanPrefs()` first when it did not come from `captionPrefs()`.

## Returns

A record of variable names to strings. `--m-cap-size` is `calc(var(--m-cap-base) * size)`, so the parent should define `--m-cap-base` (the overlay does). `--m-cap-bg` is `transparent` at opacity 0, else the box colour mixed with transparency by the opacity. `--m-cap-edge` comes from `edgeShadow()`. `--m-cap-font` is the stack from `CAPTION_FONTS` or the family as written.

## Example

```tsx
import { captionPrefs, captionVars, cleanPrefs } from "march/player";

const prefs = captionPrefs();

export const MyCaption = (p: { text: string }) => (
  <div style={() => ({ "--m-cap-base": "1.25rem", ...captionVars(cleanPrefs(prefs())) })}>
    <span style={{ fontFamily: "var(--m-cap-font)", fontSize: "var(--m-cap-size)", color: "var(--m-cap-color)",
      background: "var(--m-cap-bg)", textShadow: "var(--m-cap-edge)" }}>{p.text}</span>
  </div>
);
```

## Common mistakes

- Forgetting `--m-cap-base`: without it `--m-cap-size` is not a valid size. Set a base font size on the container.
- Expecting `position` to appear in the variables: it does not.
