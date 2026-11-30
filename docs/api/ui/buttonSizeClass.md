`buttonSizeClass(size)` turns a button size name into the CSS class that draws it: `"sm"` gives `"m-btn-sm"`, `"lg"`
gives `"m-btn-lg"`, and `"md"` (the default size), `null` or `undefined` give `undefined`, because the medium size is
the base style of `.m-btn` and needs no extra class. One function keeps the mapping in one place, so `Button`,
`IconButton` and the trigger of `Menu` / `Dropdown` are the same height when they share a `size`.

It is an internal building block exported for component authors. In app code pass `size="sm"` to the component; you
only need this function when you draw your own element with the button classes and want it to match.

## Parameters

- `s` — `"sm"`, `"md"`, `"lg"`, `null` or `undefined`. IconButton's extra `"xs"` is not handled here (IconButton
  maps it to `m-btn-xs` itself).

## Returns

A class name string, or `undefined`. `undefined` is safe to hand to `cx` / a `class` array: it is skipped.

## Example

```tsx
import { buttonSizeClass, type ButtonSize } from "march/ui";

// a <label> that looks like a button, for a hidden file input
function UploadLabel(props: { size?: ButtonSize; children?: unknown }) {
  return <label class={["m-btn", "m-btn-secondary", buttonSizeClass(props.size)]}>
    <input type="file" hidden />
    {props.children}
  </label>;
}
```

## Common mistakes

- Expecting a class for `"md"`: there is none; styling `.m-btn-md` in your CSS does nothing.
- Passing `"xs"`: it returns `undefined`. Only IconButton has an extra-small size.
