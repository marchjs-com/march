`svgIcon(def, cls?, label?)` creates a new `<svg>` element showing an icon and returns it. It is the plain-DOM way to
get an icon: no component, no signals, just an element you can append, insert or hand to a library. `<Icon>` is built on
the same drawing code, so the result looks identical.

## When to use

- You write imperative DOM code (a tooltip, a canvas overlay, a third-party widget that accepts an element): **svgIcon**.
- Inside March JSX, use `<Icon of={…} />`, which also updates when props change.
- You already have the `<svg>` and want to change what it shows: **paintIcon**.

## How it works

It creates an `<svg>` with `document.createElementNS` and calls `paintIcon` on it once: `viewBox 0 0 24 24`, `class`,
`data-icon`, `focusable="false"`, one child per shape, any `paint` hook of the icon. With no label the element is
`aria-hidden="true"` (decorative); with a label it gets `role="img"` and `aria-label`. The element is not reactive: if
the icon, size or label must change later, call `paintIcon` on it again. The stroke is `currentColor`, so the colour comes
from the CSS `color` of the place you insert it; its width follows `--m-icon-stroke`. It needs a DOM (it uses `document`),
so on the server or in a worker it is not available.

## Parameters

- `def` — the icon (`IconDef`), for example `users` from `march/icons` or your own `defineIcon(...)`.
- `cls` — class attribute; default `"m-svg"` (1rem). For another size add a class: `"m-svg m-svg-lg"` (`xs`, `sm`, `md`,
  `lg`, `xl`, `em`).
- `label` — accessible name. Without it the icon is decorative.

## Returns

A new `SVGSVGElement`, not yet in the document.

## Example

```ts
import { svgIcon, search, check } from "march/icons";

// plain DOM: build a labelled button with an icon, no framework involved
function makeSearchButton(onSearch: () => void): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.append(svgIcon(search, "m-svg m-svg-lg"), " Search"); // decorative icon, the text names the button
  btn.addEventListener("click", onSearch);
  return btn;
}

// a meaningful standalone icon needs a label
const done = svgIcon(check, "m-svg m-svg-xl", "Completed");
document.body.append(makeSearchButton(() => console.log("search")), done);
```

## Common mistakes

- Expecting it to follow signals: it draws once. Use `<Icon>` for live props, or repaint with `paintIcon`.
- Giving a standalone icon no `label`: screen readers skip it. If it carries meaning, label it.
- Setting `width`/`height` attributes and being surprised the CSS size wins: size through a class.
