`isRtl(el)` tells you whether the text of an element runs right to left (Arabic, Hebrew, Persian, Urdu…). It checks the element's computed CSS `direction` first and falls back to the nearest `dir` attribute above it. Use it when you animate or position something along the reading direction and want it mirrored for RTL text.

## When to use

- Mirroring your own movement, offset or icon for RTL text: **isRtl**.
- Mirroring a whole component's layout: use logical CSS properties (`margin-inline-start`, `inset-inline`) instead of checking in code.

## How it works

- Parameter `el`: an `Element`, or `null` / `undefined`, which gives `false`.
- Returns `true` for right to left and `false` for left to right (the default when nothing says otherwise).
- It reads `getComputedStyle(el).direction` (one style read), so call it once per animation, not per frame. If the element is detached or the style cannot be read, it uses the closest ancestor with a `dir` attribute and compares it to `"rtl"`.
- The text animations call it to mirror their direction: **slideIn**, **tilt**, **skewIn**, **wipe**, **highlight**, **underline**, **gradientSweep** and **strokeDraw** move from the right in RTL text.

## Parameters

- `el` — the element to check, or `null` / `undefined` (gives `false`).

## Returns

`true` when the text runs right to left, otherwise `false`.

## Example

```ts
import { isRtl } from "march/motion/text";

const label = document.querySelector(".tag") as HTMLElement;

// Slide the label in from the reading-start side
const sign = isRtl(label) ? -1 : 1;
label.animate(
  { transform: [`translateX(${-24 * sign}px)`, "translateX(0)"], opacity: [0, 1] },
  { duration: 400, easing: "ease-out" },
);
```

## Common mistakes

- Calling it on an element that is not yet in the document and has no `dir` ancestor: it returns `false` even though it will later sit in an RTL page. Call it after the element is attached.
- Reading it once at startup and caching the result: the language or direction can change at runtime; read it again when you animate.
