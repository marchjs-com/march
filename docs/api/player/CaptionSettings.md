`CaptionSettings` is the viewer's caption look as a panel: font, size, text colour, box colour and opacity, edge (outline, shadow, raised, depressed) and position, with a live preview over a picture. Everything is saved, and every `CaptionOverlay` and `VideoPlayer` that reads the same key changes at once.

## When to use

- A "Subtitle appearance" section in a player menu or a settings page; accessibility settings for captions.
- Letting people choose bigger text or a stronger background for readability.
- Only a preset, such as "large text": set values on `captionPrefs()` yourself.

## How it works

It edits the signal from `captionPrefs(storageKey)`. The saved value is shared by key, so several panels and overlays on the page agree. Pass `storageKey={false}` for a local, unsaved value (a preview inside a dialog). The look is written to `--m-cap-*` variables (see `captionVars()`) and the preview draws sample text with them. `controls` picks which parts to show, for example only size and edge; `preview` is the sample text.

## Props

- `storageKey`: Storage key shared with the overlays (default "m-captions"); false: a local, unsaved value.
- `value`: Your own settings signal instead of the saved one.
- `onChange`: Called with the whole settings after every change.
- `controls`: The controls shown, in order (default all).
- `preview`: The live preview: true (default), false, or its sample text.
- `colors`: Text colors offered (default white, yellow, cyan, green, pink, black).
- `backgrounds`: Box colors offered (default black, slate, white, navy).
- `fonts`: Fonts offered: names of CAPTION_FONTS or `{ value, label }` (value: a font family).
- `reset`: The reset button: true (default), false, or its text.
- `labels`: Own texts: font, size, color, background, opacity, edge, position, top, bottom, reset, sample, and edge / font names.
- `class`: Extra classes on the root.

## Example

```tsx
import { CaptionSettings } from "march/player";

// the saved look that every CaptionOverlay and VideoPlayer reads
export const Full = () => <CaptionSettings />;

// a compact version for a player menu
export const Small = () => <CaptionSettings controls={["size", "color", "edge"]} preview="Merhaba!" />;

// a preview inside a dialog that does not touch the saved look
export const Draft = () => <CaptionSettings storageKey={false} />;
```

## Common mistakes

- Using a different `storageKey` than the overlay: the panel then edits a value the overlay never reads.
- Expecting `false` to save: a local value is dropped with the component.
- Showing every control in a small menu: choose a few with `controls`.
